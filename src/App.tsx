import { useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  INITIAL_AUDIT_LOG,
  INITIAL_COLUMNS,
  INITIAL_INSIGHTS,
  INITIAL_ROWS,
  INITIAL_SHEET_SUBTITLE,
  INITIAL_SHEET_TITLE,
  INITIAL_TEAM_MEMBERS,
} from './data/initialSheet';
import { colIndexToLetter, evaluateSheet, parseCellCoord } from './lib/formulaEngine';
import type {
  AiActionFeedback,
  AiCommandResponse,
  AiGenerateSheetResponse,
  AuditEntry,
  ColumnFormat,
  SheetInsights,
  SheetTemplate,
  SidebarTab,
  SpreadsheetColumn,
  SpreadsheetRow,
  TeamMember,
} from './types/spreadsheet';
import { TopNavHeader } from './components/TopNavHeader';
import { AiCommandBar } from './components/AiCommandBar';
import { FormulaInspectorBar } from './components/FormulaInspectorBar';
import { SpreadsheetGrid } from './components/SpreadsheetGrid';
import { TeamInsightsSidebar } from './components/TeamInsightsSidebar';
import { NewTeamSheetModal } from './components/NewTeamSheetModal';
import { MemberAvatar } from './components/MemberAvatar';

function normalizeFormat(raw: string): ColumnFormat {
  const lower = raw.toLowerCase().trim();
  if (
    lower === 'currency' ||
    lower === 'member' ||
    lower === 'percent' ||
    lower === 'number' ||
    lower === 'status'
  ) {
    return lower;
  }
  return 'text';
}

export default function App() {
  const [sheetTitle, setSheetTitle] = useState(INITIAL_SHEET_TITLE);
  const [sheetSubtitle, setSheetSubtitle] = useState(INITIAL_SHEET_SUBTITLE);
  const [members, setMembers] = useState<TeamMember[]>(INITIAL_TEAM_MEMBERS);
  const [activeActor, setActiveActor] = useState<TeamMember>(INITIAL_TEAM_MEMBERS[0]);
  const [columns, setColumns] = useState<SpreadsheetColumn[]>(INITIAL_COLUMNS);
  const [rows, setRows] = useState<SpreadsheetRow[]>(INITIAL_ROWS);
  const [auditLog, setAuditLog] = useState<AuditEntry[]>(INITIAL_AUDIT_LOG);
  const [insights, setInsights] = useState<SheetInsights>(INITIAL_INSIGHTS);

  const [selectedCoord, setSelectedCoord] = useState('F4');
  const [activeSidebarTab, setActiveSidebarTab] = useState<SidebarTab>('team');
  const [nudgedMembers, setNudgedMembers] = useState<Record<string, string>>({});

  const [isAiRunning, setIsAiRunning] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [lastFeedback, setLastFeedback] = useState<AiActionFeedback | null>(null);

  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isGeneratingSheet, setIsGeneratingSheet] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const gridRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);

  const evaluatedMap = useMemo(() => evaluateSheet(columns, rows), [columns, rows]);

  const selectedParsed = useMemo(() => parseCellCoord(selectedCoord), [selectedCoord]);
  const selectedColumn = useMemo(
    () => columns.find((c) => c.letter === selectedParsed?.colLetter),
    [columns, selectedParsed]
  );
  const selectedEvaluated = evaluatedMap.get(selectedCoord.toUpperCase());

  const kpiSummary = useMemo(() => {
    const estCol =
      columns.find((c) => c.format === 'currency' || c.format === 'number') ?? columns[3];
    const currencyCols = columns.filter(
      (c) => c.format === 'currency' || c.format === 'number'
    );
    const actCol = currencyCols[1] ?? columns[4];
    const statusCol = columns.find((c) => c.format === 'status') ?? columns[6];

    const dataRows = rows.filter((r) => !r.isSummary);
    let estTotal = 0;
    let actTotal = 0;
    let verifiedCount = 0;

    for (const r of dataRows) {
      if (estCol) {
        const v = evaluatedMap.get(`${estCol.letter}${r.rowNumber}`)?.value;
        estTotal += typeof v === 'number' ? v : Number(v) || 0;
      }
      if (actCol) {
        const v = evaluatedMap.get(`${actCol.letter}${r.rowNumber}`)?.value;
        actTotal += typeof v === 'number' ? v : Number(v) || 0;
      }
      if (statusCol) {
        const s = String(r.cells[statusCol.key]?.raw ?? '').toLowerCase();
        if (s.includes('verified') || s.includes('complete') || s.includes('done')) {
          verifiedCount++;
        }
      }
    }

    const variance = estTotal - actTotal;
    return {
      estLabel: estCol?.header ?? 'Estimated',
      actLabel: actCol?.header ?? 'Actual',
      estTotal,
      actTotal,
      variance,
      verifiedCount,
      totalItems: dataRows.length,
    };
  }, [columns, rows, evaluatedMap]);

  const appendAuditEntry = (entry: Omit<AuditEntry, 'id' | 'timestamp'>) => {
    setAuditLog((prev) => [
      {
        ...entry,
        id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: 'Just now',
      },
      ...prev,
    ]);
  };

  const handleUpdateCell = (rowNumber: number, colKey: string, rawInput: string) => {
    const col = columns.find((c) => c.key === colKey);
    if (!col) return;
    const coord = `${col.letter}${rowNumber}`;

    setRows((prev) =>
      prev.map((row) => {
        if (row.rowNumber !== rowNumber) return row;
        const trimmed = rawInput.trim();
        const isFormula = trimmed.startsWith('=');
        const numericVal =
          !isFormula &&
          (col.format === 'currency' || col.format === 'percent' || col.format === 'number') &&
          trimmed !== '' &&
          !Number.isNaN(Number(trimmed.replace(/[₹,\s%]/g, '')))
            ? Number(trimmed.replace(/[₹,\s%]/g, ''))
            : rawInput;

        return {
          ...row,
          cells: {
            ...row.cells,
            [colKey]: isFormula ? { raw: trimmed, formula: trimmed } : { raw: numericVal },
          },
        };
      })
    );

    appendAuditEntry({
      actorId: activeActor.id,
      actorName: activeActor.name,
      actorInitials: activeActor.initials,
      actorAvatarUrl: activeActor.avatarUrl,
      actionType: 'cell_edit',
      summary: `Updated ${col.header} (${coord}) to ${rawInput.trim() || 'empty'}`,
      cellRef: coord,
      formula: rawInput.trim().startsWith('=') ? rawInput.trim() : undefined,
    });
  };

  const handleCommitFromFormulaBar = (coord: string, newRaw: string) => {
    const parsed = parseCellCoord(coord);
    if (!parsed) return;
    const col = columns.find((c) => c.letter === parsed.colLetter);
    if (!col) return;
    handleUpdateCell(parsed.rowNumber, col.key, newRaw);
  };

  const handleAddRow = () => {
    const dataRows = rows.filter((r) => !r.isSummary);
    const summaryRow = rows.find((r) => r.isSummary);
    const nextRowNum = (dataRows[dataRows.length - 1]?.rowNumber ?? 1) + 1;

    const newCells: SpreadsheetRow['cells'] = {};
    for (const col of columns) {
      if (col.letter === 'A') {
        newCells[col.key] = { raw: 'New Line Item' };
      } else if (col.format === 'member') {
        newCells[col.key] = { raw: activeActor.name };
      } else if (col.letter === 'C') {
        newCells[col.key] = { raw: 'Operations' };
      } else if (col.format === 'status') {
        newCells[col.key] = { raw: 'Pending' };
      } else if (col.letter === 'F' && columns[3] && columns[4]) {
        const fStr = `=D${nextRowNum}-E${nextRowNum}`;
        newCells[col.key] = { raw: fStr, formula: fStr };
      } else if (col.format === 'currency' || col.format === 'number') {
        newCells[col.key] = { raw: 0 };
      } else {
        newCells[col.key] = { raw: '' };
      }
    }

    const newRow: SpreadsheetRow = {
      id: `r-${Date.now()}`,
      rowNumber: nextRowNum,
      cells: newCells,
    };

    const updatedDataRows = [...dataRows, newRow];

    if (summaryRow) {
      const shiftedSummaryRowNum = nextRowNum + 1;
      const updatedSummaryCells: SpreadsheetRow['cells'] = {};
      const lastDataRow = nextRowNum;
      for (const col of columns) {
        const existing = summaryRow.cells[col.key];
        if (existing?.formula) {
          const updatedFormula = existing.formula.replace(
            /([A-Z]+)(\d+):([A-Z]+)(\d+)/gi,
            (_match, c1, r1, c2) => `${c1}${r1}:${c2}${lastDataRow}`
          );
          updatedSummaryCells[col.key] = { raw: updatedFormula, formula: updatedFormula };
        } else if (col.letter === 'C') {
          updatedSummaryCells[col.key] = { raw: `${updatedDataRows.length} Line Items` };
        } else if (col.format === 'status' && existing?.raw) {
          updatedSummaryCells[col.key] = existing;
        } else {
          updatedSummaryCells[col.key] = existing ?? { raw: '' };
        }
      }

      setRows([
        ...updatedDataRows,
        {
          ...summaryRow,
          rowNumber: shiftedSummaryRowNum,
          cells: updatedSummaryCells,
        },
      ]);
    } else {
      setRows(updatedDataRows);
    }

    setSelectedCoord(`A${nextRowNum}`);
    appendAuditEntry({
      actorId: activeActor.id,
      actorName: activeActor.name,
      actorInitials: activeActor.initials,
      actorAvatarUrl: activeActor.avatarUrl,
      actionType: 'row_added',
      summary: `Added Row ${nextRowNum} assigned to ${activeActor.name}`,
      cellRef: `A${nextRowNum}`,
    });
  };

  const handleRunAiPrompt = async (prompt: string) => {
    setIsAiRunning(true);
    setAiError(null);
    setLastFailedPrompt(null);

    try {
      const compactRows = rows.map((r) => {
        const values: Record<string, string | number> = {};
        for (const col of columns) {
          const ev = evaluatedMap.get(`${col.letter}${r.rowNumber}`);
          values[col.letter] = ev?.formula ?? r.cells[col.key]?.raw ?? '';
        }
        return {
          rowNumber: r.rowNumber,
          isSummary: Boolean(r.isSummary),
          cells: values,
        };
      });

      const response = await fetch('/api/ai/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          sheetTitle,
          activeCell: selectedCoord,
          columns: columns.map((c) => ({ letter: c.letter, header: c.header, format: c.format })),
          rows: compactRows,
          members: members.map((m) => ({ name: m.name, role: m.role })),
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || 'Failed to execute AI command.');
      }

      const aiResult = payload as AiCommandResponse;

      const nextColumns = [...columns];
      let nextRows = rows.map((r) => ({ ...r, cells: { ...r.cells } }));
      let firstAffectedCoord: string | null = null;
      let appliedCount = 0;

      if (Array.isArray(aiResult.newColumns) && aiResult.newColumns.length > 0) {
        const dataRowNums = nextRows.filter((r) => !r.isSummary).map((r) => r.rowNumber);
        const firstDataRow = dataRowNums[0] ?? 2;
        const lastDataRow = dataRowNums[dataRowNums.length - 1] ?? 9;

        for (const newCol of aiResult.newColumns) {
          const existingIdx = nextColumns.findIndex(
            (c) => c.header.toLowerCase() === newCol.header.toLowerCase()
          );
          let colLetter: string;
          let colKey: string;

          if (existingIdx >= 0) {
            colLetter = nextColumns[existingIdx].letter;
            colKey = nextColumns[existingIdx].key;
          } else {
            colLetter = colIndexToLetter(nextColumns.length);
            colKey = `col_${colLetter}`;
            nextColumns.push({
              key: colKey,
              letter: colLetter,
              header: newCol.header,
              format: normalizeFormat(newCol.format),
              width: '138px',
            });
          }

          nextRows = nextRows.map((row) => {
            if (row.isSummary) {
              const sumFormula =
                newCol.summaryFormula && newCol.summaryFormula.startsWith('=')
                  ? newCol.summaryFormula
                  : newCol.format === 'percent'
                    ? `=AVERAGE(${colLetter}${firstDataRow}:${colLetter}${lastDataRow})`
                    : `=SUM(${colLetter}${firstDataRow}:${colLetter}${lastDataRow})`;
              return {
                ...row,
                cells: {
                  ...row.cells,
                  [colKey]: { raw: sumFormula, formula: sumFormula },
                },
              };
            }

            const rowFormula = newCol.formulaTemplate
              .replace(/\{row\}/gi, String(row.rowNumber))
              .trim();
            const safeFormula = rowFormula.startsWith('=') ? rowFormula : `=${rowFormula}`;
            appliedCount++;
            if (!firstAffectedCoord) {
              firstAffectedCoord = `${colLetter}${row.rowNumber}`;
            }

            return {
              ...row,
              cells: {
                ...row.cells,
                [colKey]: { raw: safeFormula, formula: safeFormula },
              },
            };
          });
        }
      }

      if (Array.isArray(aiResult.cellUpdates) && aiResult.cellUpdates.length > 0) {
        for (const upd of aiResult.cellUpdates) {
          const targetCol = nextColumns.find(
            (c) => c.letter.toUpperCase() === upd.colLetter.toUpperCase()
          );
          if (!targetCol) continue;

          nextRows = nextRows.map((row) => {
            if (row.rowNumber !== upd.rowNumber) return row;
            const rawText = upd.formula ?? upd.value;
            const isFormula = typeof rawText === 'string' && rawText.trim().startsWith('=');
            const numericVal =
              !isFormula &&
              (targetCol.format === 'currency' ||
                targetCol.format === 'percent' ||
                targetCol.format === 'number') &&
              !Number.isNaN(Number(String(rawText).replace(/[₹,\s%]/g, '')))
                ? Number(String(rawText).replace(/[₹,\s%]/g, ''))
                : rawText;

            appliedCount++;
            if (!firstAffectedCoord) {
              firstAffectedCoord = `${targetCol.letter}${row.rowNumber}`;
            }

            return {
              ...row,
              cells: {
                ...row.cells,
                [targetCol.key]: isFormula
                  ? { raw: rawText.trim(), formula: rawText.trim() }
                  : { raw: numericVal },
              },
            };
          });
        }
      }

      if (Array.isArray(aiResult.flaggedRowNumbers) && aiResult.flaggedRowNumbers.length > 0) {
        const flagSet = new Set(aiResult.flaggedRowNumbers);
        nextRows = nextRows.map((row) => {
          if (row.isSummary) return row;
          if (flagSet.has(row.rowNumber)) {
            appliedCount++;
            if (!firstAffectedCoord) {
              firstAffectedCoord = `F${row.rowNumber}`;
            }
            return {
              ...row,
              flaggedRed: true,
              flagReason: aiResult.flagReason || 'Flagged over budget by TeamSheet AI',
            };
          }
          return row;
        });
      }

      if (Array.isArray(aiResult.nudges) && aiResult.nudges.length > 0) {
        const newNudges: Record<string, string> = {};
        for (const nudge of aiResult.nudges) {
          const found = members.find(
            (m) =>
              m.name.toLowerCase() === nudge.memberName.toLowerCase() ||
              m.name.toLowerCase().includes(nudge.memberName.toLowerCase())
          );
          if (found) {
            newNudges[found.id] = nudge.message;
            appendAuditEntry({
              actorId: activeActor.id,
              actorName: activeActor.name,
              actorInitials: activeActor.initials,
              actorAvatarUrl: activeActor.avatarUrl,
              actionType: 'nudge',
              summary: `AI notified ${found.name}: "${nudge.message}"`,
            });
          }
        }
        setNudgedMembers((prev) => ({ ...prev, ...newNudges }));
      }

      if (
        aiResult.chartType ||
        aiResult.chartTitle ||
        (aiResult.insights && aiResult.insights.length > 0)
      ) {
        setInsights((prev) => ({
          chartType:
            aiResult.chartType === 'donut' || aiResult.chartType === 'bar'
              ? aiResult.chartType
              : prev.chartType,
          chartTitle: aiResult.chartTitle || prev.chartTitle,
          bullets:
            aiResult.insights && aiResult.insights.length > 0
              ? aiResult.insights.slice(0, 3)
              : prev.bullets,
        }));
      }

      if (
        aiResult.switchInsightTab === 'team' ||
        aiResult.switchInsightTab === 'audit' ||
        aiResult.switchInsightTab === 'insights'
      ) {
        setActiveSidebarTab(aiResult.switchInsightTab);
      }

      setColumns(nextColumns);
      setRows(nextRows);

      if (firstAffectedCoord) {
        setSelectedCoord(firstAffectedCoord);
      }

      setLastFeedback({
        prompt,
        summary: aiResult.summary,
        formulaUsed: aiResult.formulaUsed,
        formulaExplanation: aiResult.formulaExplanation,
        appliedCount,
      });

      appendAuditEntry({
        actorId: activeActor.id,
        actorName: activeActor.name,
        actorInitials: activeActor.initials,
        actorAvatarUrl: activeActor.avatarUrl,
        actionType: 'prompt',
        summary: `Prompted: "${prompt}" — ${aiResult.summary}`,
        formula: aiResult.formulaUsed,
      });
    } catch (err) {
      setLastFailedPrompt(prompt);
      setAiError(err instanceof Error ? err.message : 'Unable to process AI command.');
    } finally {
      setIsAiRunning(false);
    }
  };

  const handleGenerateNewSheet = async ({
    template,
    projectTitle,
    prompt,
    members: modalMembers,
  }: {
    template: SheetTemplate;
    projectTitle: string;
    prompt: string;
    members: TeamMember[];
  }) => {
    setIsGeneratingSheet(true);
    setModalError(null);

    try {
      const response = await fetch('/api/ai/generate-sheet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateName: template.name,
          projectTitle,
          prompt,
          members: modalMembers.map((m) => ({ name: m.name, role: m.role })),
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || 'Failed to generate new team sheet.');
      }

      const generated = payload as AiGenerateSheetResponse;

      const newCols: SpreadsheetColumn[] = generated.columns.map((c, idx) => {
        const letter = colIndexToLetter(idx);
        return {
          key: `col_${letter}`,
          letter,
          header: c.header,
          format: normalizeFormat(c.format),
          width: idx === 0 ? '220px' : '136px',
        };
      });

      const newRows: SpreadsheetRow[] = generated.rows.map((r, idx) => {
        const rowNum = idx + 2;
        const cells: SpreadsheetRow['cells'] = {};
        newCols.forEach((col, cIdx) => {
          const rawStr = String(r.values[cIdx] ?? '');
          const trimmed = rawStr.trim();
          const isFormula = trimmed.startsWith('=');
          const isNumCol =
            col.format === 'currency' || col.format === 'percent' || col.format === 'number';
          const numVal =
            !isFormula &&
            isNumCol &&
            trimmed !== '' &&
            !Number.isNaN(Number(trimmed.replace(/[₹,\s%]/g, '')))
              ? Number(trimmed.replace(/[₹,\s%]/g, ''))
              : rawStr;

          cells[col.key] = isFormula ? { raw: trimmed, formula: trimmed } : { raw: numVal };
        });

        return {
          id: `gen-r-${rowNum}-${Date.now()}`,
          rowNumber: rowNum,
          isSummary: Boolean(r.isSummary),
          cells,
        };
      });

      setSheetTitle(generated.title || projectTitle);
      setSheetSubtitle(generated.subtitle || `${template.name} · Generated by TeamSheet AI`);
      setMembers(modalMembers);
      setActiveActor(modalMembers[0]);
      setColumns(newCols);
      setRows(newRows);
      setSelectedCoord(newCols[5] ? 'F2' : 'A2');
      setNudgedMembers({});
      setInsights({
        chartType: 'bar',
        chartTitle: generated.chartTitle || `${generated.title} Breakdown`,
        bullets: generated.insights?.slice(0, 3) ?? [],
      });
      setLastFeedback({
        prompt,
        summary: `Generated "${generated.title || projectTitle}" with live Excel formulas`,
        formulaUsed: '=SUM(D2:D9)',
        formulaExplanation: 'Automatically wired row calculations and summary totals.',
        appliedCount: newRows.length,
      });
      setAuditLog([
        {
          id: `a-create-${Date.now()}`,
          actorId: modalMembers[0].id,
          actorName: modalMembers[0].name,
          actorInitials: modalMembers[0].initials,
          actorAvatarUrl: modalMembers[0].avatarUrl,
          actionType: 'sheet_created',
          summary: `Created "${generated.title || projectTitle}" from ${template.name} template`,
          formula: '=D2-E2',
          timestamp: 'Just now',
        },
      ]);
      setIsNewModalOpen(false);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to generate sheet.');
    } finally {
      setIsGeneratingSheet(false);
    }
  };

  const handleSendManualNudge = (member: TeamMember, message: string) => {
    setNudgedMembers((prev) => ({ ...prev, [member.id]: message }));
    appendAuditEntry({
      actorId: activeActor.id,
      actorName: activeActor.name,
      actorInitials: activeActor.initials,
      actorAvatarUrl: activeActor.avatarUrl,
      actionType: 'nudge',
      summary: `Nudged ${member.name}: "${message}"`,
    });
  };

  const handleExportCsv = () => {
    const headerLine = columns.map((c) => `"${c.header.replace(/"/g, '""')}"`).join(',');
    const bodyLines = rows.map((row) =>
      columns
        .map((col) => {
          const val = evaluatedMap.get(`${col.letter}${row.rowNumber}`)?.displayValue ?? '';
          return `"${String(val).replace(/"/g, '""')}"`;
        })
        .join(',')
    );
    const csv = [headerLine, ...bodyLines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sheetTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetDemo = () => {
    setSheetTitle(INITIAL_SHEET_TITLE);
    setSheetSubtitle(INITIAL_SHEET_SUBTITLE);
    setMembers(INITIAL_TEAM_MEMBERS);
    setActiveActor(INITIAL_TEAM_MEMBERS[0]);
    setColumns(INITIAL_COLUMNS);
    setRows(INITIAL_ROWS);
    setAuditLog(INITIAL_AUDIT_LOG);
    setInsights(INITIAL_INSIGHTS);
    setSelectedCoord('F4');
    setNudgedMembers({});
    setLastFeedback(null);
    setAiError(null);
    setLastFailedPrompt(null);
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-[#F8FAFC] text-slate-900">
      {/* Deep Navy Top Workspace Bar */}
      <TopNavHeader
        activeSidebarTab={activeSidebarTab}
        onSelectSidebarTab={(tab) => {
          setActiveSidebarTab(tab);
          sidebarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }}
        onFocusGrid={() => gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        onExportCsv={handleExportCsv}
        onOpenNewSheet={() => {
          setModalError(null);
          setIsNewModalOpen(true);
        }}
      />

      {/* Full-Height Docked 2-Pane Split Workspace */}
      <div id="workspace" className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Left/Center Main Spreadsheet Canvas */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#F8FAFC]">
          {/* Inline Project Title + Tabular KPI Summary Strip */}
          <div className="bg-white border-b border-slate-200 px-4 lg:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 truncate">
                  {sheetTitle}
                </h1>
                <button
                  type="button"
                  onClick={handleResetDemo}
                  title="Reset to default National B-Plan sheet"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-slate-700 transition-colors shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-500 truncate">{sheetSubtitle}</p>
            </div>

            {/* Clean Inline KPI Summary (no card-inside-card clutter) */}
            <div className="flex flex-wrap items-center gap-4 sm:gap-5 text-xs">
              <div>
                <span className="text-slate-400 mr-1.5">Budget</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  ₹{Math.round(kpiSummary.estTotal).toLocaleString('en-IN')}
                </span>
              </div>
              <span className="h-3.5 w-px bg-slate-200 hidden sm:inline-block" aria-hidden="true" />
              <div>
                <span className="text-slate-400 mr-1.5">Spent</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  ₹{Math.round(kpiSummary.actTotal).toLocaleString('en-IN')}
                </span>
              </div>
              <span className="h-3.5 w-px bg-slate-200 hidden sm:inline-block" aria-hidden="true" />
              <div>
                <span className="text-slate-400 mr-1.5">Variance</span>
                <span
                  className={`font-mono tabular-nums font-semibold ${
                    kpiSummary.variance < 0 ? 'text-rose-700' : 'text-[#059669]'
                  }`}
                >
                  {kpiSummary.variance < 0
                    ? `-₹${Math.abs(Math.round(kpiSummary.variance)).toLocaleString('en-IN')}`
                    : `+₹${Math.round(kpiSummary.variance).toLocaleString('en-IN')}`}
                </span>
              </div>
              <span className="h-3.5 w-px bg-slate-200 hidden sm:inline-block" aria-hidden="true" />
              <div className="flex items-center gap-2">
                <span className="font-mono tabular-nums font-semibold text-[#059669]">
                  {kpiSummary.verifiedCount}/{kpiSummary.totalItems} verified
                </span>
                <div className="hidden sm:flex -space-x-1.5" aria-label="Active team members">
                  {members.slice(0, 4).map((m) => (
                    <MemberAvatar key={m.id} member={m} size="xs" />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Sleek AI Command Bar */}
          <AiCommandBar
            isProcessing={isAiRunning}
            errorMessage={aiError}
            lastFailedPrompt={lastFailedPrompt}
            onDismissError={() => {
              setAiError(null);
              setLastFailedPrompt(null);
            }}
            lastFeedback={lastFeedback}
            onDismissFeedback={() => setLastFeedback(null)}
            onRunPrompt={handleRunAiPrompt}
            members={members}
            activeActor={activeActor}
            onSelectActor={setActiveActor}
          />

          {/* Docked Formula Inspector Bar */}
          <FormulaInspectorBar
            selectedCoord={selectedCoord}
            evaluatedCell={selectedEvaluated}
            column={selectedColumn}
            columns={columns}
            evaluatedMap={evaluatedMap}
            onCommitFormulaOrValue={handleCommitFromFormulaBar}
          />

          {/* Scrollable Spreadsheet Workspace Canvas */}
          <div ref={gridRef} className="flex-1 overflow-y-auto sheet-scroll p-4 lg:p-5">
            <SpreadsheetGrid
              columns={columns}
              rows={rows}
              members={members}
              evaluatedMap={evaluatedMap}
              selectedCoord={selectedCoord}
              onSelectCell={setSelectedCoord}
              onUpdateCell={handleUpdateCell}
              onAddRow={handleAddRow}
              onClearFlags={() =>
                setRows((prev) =>
                  prev.map((r) => ({ ...r, flaggedRed: false, flagReason: undefined }))
                )
              }
            />
          </div>
        </div>

        {/* Right Docked Leadership & Accountability Panel */}
        <div
          ref={sidebarRef}
          className="w-full lg:w-[370px] xl:w-[395px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 bg-white flex flex-col min-h-0"
        >
          <TeamInsightsSidebar
            activeTab={activeSidebarTab}
            onChangeTab={setActiveSidebarTab}
            members={members}
            columns={columns}
            rows={rows}
            evaluatedMap={evaluatedMap}
            auditLog={auditLog}
            insights={insights}
            onChangeChartType={(chartType) => setInsights((prev) => ({ ...prev, chartType }))}
            nudgedMembers={nudgedMembers}
            onSendNudge={handleSendManualNudge}
          />
        </div>
      </div>

      {/* Start New Team Sheet Modal */}
      <NewTeamSheetModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        existingMembers={members}
        isGenerating={isGeneratingSheet}
        errorMessage={modalError}
        onGenerateSheet={handleGenerateNewSheet}
      />
    </div>
  );
}
