import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const MODEL_CHAIN = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err);
  return (
    text.includes('503') ||
    text.includes('UNAVAILABLE') ||
    text.includes('high demand') ||
    text.includes('429') ||
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('DEADLINE_EXCEEDED') ||
    text.includes('500')
  );
}

async function generateWithResilience(
  ai: GoogleGenAI,
  params: {
    contents: string;
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  }
): Promise<string> {
  let lastError: unknown;

  for (const model of MODEL_CHAIN) {
    const maxAttempts = model === 'gemini-4-hydrogen' ? 2 : 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: params.contents,
          config: {
            systemInstruction: params.systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: params.responseSchema as never,
          },
        });
        return (response.text ?? '{}').trim();
      } catch (err) {
        lastError = err;
        if (!isTransientError(err)) {
          throw err;
        }
        // Exponential backoff before retry or model fallback
        await sleep(attempt * 550);
      }
    }
  }

  throw lastError;
}

function extractCleanError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unexpected server error');

  // Parse nested JSON error strings returned by SDK if present
  let extractedMsg = raw;
  try {
    const jsonStart = raw.indexOf('{');
    if (jsonStart !== -1) {
      const parsed = JSON.parse(raw.slice(jsonStart));
      if (parsed?.error?.message) {
        extractedMsg = String(parsed.error.message);
      }
    }
  } catch {
    // Keep original message if not JSON
  }

  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return { status: 503, message: raw };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 400,
      message: 'Gemini API authentication failed. Please check your key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached temporarily. Please wait a few seconds and retry.',
    };
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return {
      status: 503,
      message: 'AI service is experiencing temporary high demand. Click Retry to run your prompt again.',
    };
  }

  return { status: 500, message: extractedMsg };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/ai/command', async (req, res) => {
    try {
      const { prompt, sheetTitle, columns, rows, members, activeCell } = req.body ?? {};
      if (typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Prompt text is required.' });
        return;
      }

      const ai = getGeminiClient();

      const compactContext = {
        sheetTitle: String(sheetTitle ?? 'Team Spreadsheet'),
        activeCell: activeCell ?? 'A2',
        columns: Array.isArray(columns) ? columns : [],
        rows: Array.isArray(rows) ? rows : [],
        members: Array.isArray(members) ? members : [],
      };

      const systemInstruction = `You are TeamSheet AI, an expert collaborative spreadsheet and financial modeling assistant for student teams.
You translate plain-English prompts into REAL Excel formulas and structured spreadsheet operations.

Rules for Excel formulas:
- Data rows start at Row 2 (rowNumber: 2, 3, 4...). Summary/total row is marked isSummary: true (e.g. Row 10).
- Columns use Excel letters A, B, C, D, E, F, G, H... in exact order from the provided columns list.
- When adding a new column (e.g. "18% GST", "Net Profit", "Margin %", "Projected Revenue", "Budget Utilization %"), provide a valid formulaTemplate using {row} as placeholder for the row number, e.g. "=ROUND(E{row}*0.18, 0)" or "=ROUND((D{row}-E{row})/D{row}*100, 1)" or "=IF(E{row}>D{row}, \"Over Budget\", \"On Track\")".
- Also provide a valid summaryFormula for the total row if appropriate, e.g. "=SUM(H2:H9)" or "=AVERAGE(H2:H9)", using the new column's assigned letter (next available letter after existing columns).
- Supported functions in our live Excel engine: SUM, AVERAGE, MIN, MAX, COUNT, COUNTA, COUNTIF, SUMIF, ROUND, ABS, IF (with >, <, >=, <=, =, <>), basic arithmetic (+, -, *, /), parentheses, and & string concatenation.
- IMPORTANT: Never output unsupported Excel functions like VLOOKUP, XLOOKUP, INDEX, MATCH, or array formulas. Stick strictly to the supported functions above.
- If the user asks to "Calculate net profit & margin % for all rows" and there is no Revenue column yet, add two calculated columns using real Excel formulas referencing existing columns (e.g. "Net Variance (₹)" with '=D{row}-E{row}' and "Margin %" with '=IF(D{row}>0, ROUND((D{row}-E{row})/D{row}*100, 1), 0)'). If adding multiple columns in the SAME response where the 2nd depends on the 1st, reference the exact next letters (e.g. if existing are A..G, 1st new column is H, 2nd new column is I).
- If the user asks to "Flag rows over budget in red & notify owner", examine the numeric values in Estimated vs Actual (where Actual > Estimated or Variance < 0), return their rowNumbers in flaggedRowNumbers, set flagReason, and populate nudges for the exact assigned memberName(s) of those rows.
- If the user asks to "Summarize team progress & pending sections", set switchInsightTab to "team", provide 3 crisp data-backed insights bullets referencing actual teammate names and ₹ figures from the sheet, and optionally nudge pending owners.
- If the user asks to "Generate a revenue vs. cost chart" or any chart request, set switchInsightTab to "insights", set chartType ("bar" or "donut"), chartTitle, and 3 quantitative insights bullets.
- Keep currency in ₹ (Indian Rupees) when applicable to the sheet, and keep summary and formulaExplanation concise, educational, and student-friendly.`;

      const rawText = await generateWithResilience(ai, {
        contents: `Current Spreadsheet State:\n${JSON.stringify(compactContext, null, 2)}\n\nUser Prompt: "${prompt.trim()}"`,
        systemInstruction,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description: 'Concise 1-sentence summary of the action performed on the sheet.',
            },
            formulaUsed: {
              type: Type.STRING,
              description: 'Representative Excel formula applied or inspected, e.g. =ROUND((D2-E2)/D2*100, 1)',
            },
            formulaExplanation: {
              type: Type.STRING,
              description: 'Plain-English explanation of how the Excel formula works for students.',
            },
            newColumns: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  header: { type: Type.STRING },
                  format: {
                    type: Type.STRING,
                    description: 'One of: text, currency, percent, number, status',
                  },
                  formulaTemplate: {
                    type: Type.STRING,
                    description: 'Excel formula template using {row} placeholder, e.g. =ROUND(E{row}*0.18, 0)',
                  },
                  summaryFormula: {
                    type: Type.STRING,
                    description: 'Optional Excel formula for the summary row, e.g. =SUM(H2:H9)',
                  },
                },
                required: ['header', 'format', 'formulaTemplate'],
              },
            },
            cellUpdates: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  rowNumber: { type: Type.INTEGER },
                  colLetter: { type: Type.STRING },
                  value: { type: Type.STRING },
                  formula: { type: Type.STRING },
                },
                required: ['rowNumber', 'colLetter', 'value'],
              },
            },
            flaggedRowNumbers: {
              type: Type.ARRAY,
              items: { type: Type.INTEGER },
            },
            flagReason: { type: Type.STRING },
            nudges: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  memberName: { type: Type.STRING },
                  message: { type: Type.STRING },
                },
                required: ['memberName', 'message'],
              },
            },
            switchInsightTab: {
              type: Type.STRING,
              description: 'Optional: team, audit, or insights',
            },
            chartType: {
              type: Type.STRING,
              description: 'Optional: bar or donut',
            },
            chartTitle: { type: Type.STRING },
            insights: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            addTotalRow: { type: Type.BOOLEAN },
          },
          required: ['summary', 'formulaUsed', 'formulaExplanation'],
        },
      });

      res.json(JSON.parse(rawText));
    } catch (err) {
      const { status, message } = extractCleanError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/generate-sheet', async (req, res) => {
    try {
      const { templateName, projectTitle, prompt, members } = req.body ?? {};
      if (typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Project description prompt is required.' });
        return;
      }

      const ai = getGeminiClient();
      const memberList = Array.isArray(members) && members.length > 0 ? members : [];

      const systemInstruction = `You are TeamSheet AI. Generate a realistic, structured student team spreadsheet with 7 columns (A through G) and 8 data rows (Rows 2-9) plus 1 summary total row (Row 10, isSummary: true).
Rules:
- Column A: Task / Expense / Line Item (format: "text")
- Column B: Assigned Member (format: "member") — assign ONLY exact full names from the provided members list.
- Column C: Category (format: "text")
- Column D: Primary Target / Estimated numeric column (format: "currency" or "number") — raw numeric strings like "15000"
- Column E: Actual / Current numeric column (format: "currency" or "number") — raw numeric strings like "14200"
- Column F: Calculated Variance / Metric column (format: "currency" or "percent" or "number") — EVERY data row must use a real Excel formula starting with "=", e.g. "=D2-E2", "=D3-E3", etc.
- Column G: Status (format: "status") — use realistic values from: "Verified", "In Progress", "Over Budget", "Pending".
- Row 10 (isSummary: true): Put "Project Totals" in col A, "" in col B, "Summary" in col C, "=SUM(D2:D9)" in col D, "=SUM(E2:E9)" in col E, "=SUM(F2:F9)" in col F, and "=COUNTIF(G2:G9,\"Verified\")" in col G.
- Supported Excel functions ONLY: SUM, AVERAGE, MIN, MAX, COUNT, COUNTA, COUNTIF, SUMIF, ROUND, ABS, IF.
- Generate 3 concise, data-backed bullet insights based on the generated numbers.`;

      const rawText = await generateWithResilience(ai, {
        contents: `Template: ${String(templateName ?? 'Custom Student Project')}
Project Title: ${String(projectTitle ?? 'Student Team Sheet')}
Team Members: ${JSON.stringify(memberList)}
User Prompt: "${prompt.trim()}"`,
        systemInstruction,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            subtitle: { type: Type.STRING },
            columns: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  header: { type: Type.STRING },
                  format: { type: Type.STRING },
                },
                required: ['header', 'format'],
              },
            },
            rows: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  values: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  isSummary: { type: Type.BOOLEAN },
                },
                required: ['values'],
              },
            },
            insights: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            chartTitle: { type: Type.STRING },
          },
          required: ['title', 'subtitle', 'columns', 'rows', 'insights', 'chartTitle'],
        },
      });

      res.json(JSON.parse(rawText));
    } catch (err) {
      const { status, message } = extractCleanError(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TeamSheet AI server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
