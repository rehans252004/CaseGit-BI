import { useEffect, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, CornerDownLeft } from 'lucide-react';
import type { EvaluatedCell, SpreadsheetColumn } from '../types/spreadsheet';
import { explainFormulaInPlainEnglish } from '../lib/formulaEngine';

interface FormulaInspectorBarProps {
  selectedCoord: string;
  evaluatedCell?: EvaluatedCell;
  column?: SpreadsheetColumn;
  columns: SpreadsheetColumn[];
  evaluatedMap: Map<string, EvaluatedCell>;
  onCommitFormulaOrValue: (coord: string, newRaw: string) => void;
}

export function FormulaInspectorBar({
  selectedCoord,
  evaluatedCell,
  column,
  columns,
  evaluatedMap,
  onCommitFormulaOrValue,
}: FormulaInspectorBarProps) {
  const formulaOrRaw = evaluatedCell?.formula ?? String(evaluatedCell?.raw ?? '');
  const [draft, setDraft] = useState(formulaOrRaw);
  const [showExplanation, setShowExplanation] = useState(true);

  useEffect(() => {
    setDraft(evaluatedCell?.formula ?? String(evaluatedCell?.raw ?? ''));
  }, [selectedCoord, evaluatedCell?.formula, evaluatedCell?.raw]);

  const isFormula = (evaluatedCell?.formula ?? '').startsWith('=') || draft.trim().startsWith('=');
  const plainEnglish = explainFormulaInPlainEnglish(
    evaluatedCell?.formula ?? String(evaluatedCell?.raw ?? ''),
    columns,
    evaluatedMap
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCommitFormulaOrValue(selectedCoord, draft);
  };

  return (
    <div className="bg-white border-b border-slate-200">
      <div className="flex flex-wrap items-center gap-2 px-4 lg:px-6 py-2">
        {/* Coordinate Badge */}
        <div className="flex items-center gap-2 shrink-0">
          <span
            className="font-mono text-xs font-semibold text-white bg-[#0F172A] px-2 py-0.5 rounded min-w-[42px] text-center"
            title="Selected cell coordinate"
          >
            {selectedCoord}
          </span>
          {column && (
            <span className="hidden sm:inline text-xs font-medium text-slate-500 truncate max-w-[160px]">
              {column.header}
            </span>
          )}
        </div>

        <span className="h-4 w-px bg-slate-200 hidden sm:inline-block" aria-hidden="true" />

        {/* fx Formula Editor */}
        <form onSubmit={handleSubmit} className="flex-1 min-w-[180px] flex items-center gap-2">
          <span
            className={`font-mono text-xs italic font-semibold select-none shrink-0 ${
              isFormula ? 'text-indigo-600' : 'text-slate-400'
            }`}
          >
            fx
          </span>
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            aria-label={`Formula or value for cell ${selectedCoord}`}
            className={`w-full font-mono text-xs py-1 px-2 rounded border border-transparent hover:border-slate-200 focus:border-indigo-400 focus:bg-slate-50 focus:outline-none ${
              isFormula ? 'text-indigo-700 font-medium' : 'text-slate-800'
            }`}
          />
          {draft !== formulaOrRaw && (
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-indigo-600 text-white rounded hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0"
            >
              <CornerDownLeft className="w-3 h-3" />
              <span>Apply</span>
            </button>
          )}
        </form>

        {/* Output + Explanation Toggle */}
        <div className="flex items-center gap-3 shrink-0 ml-auto">
          {evaluatedCell?.isCalculated && (
            <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-500">
              <span>Result:</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {evaluatedCell.displayValue}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowExplanation((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded border transition-colors whitespace-nowrap shrink-0 ${
              showExplanation
                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <BookOpen className="w-3 h-3" />
            <span>Plain-English Explanation</span>
            {showExplanation ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
          </button>
        </div>
      </div>

      {/* Subtle 1-Line Plain-English Formula Explanation Strip */}
      {showExplanation && (
        <div className="px-4 lg:px-6 py-1.5 bg-indigo-50/40 border-t border-indigo-100/80 flex items-center gap-2 text-xs text-slate-700">
          <span className="font-mono text-[11px] font-semibold text-indigo-700 shrink-0">
            How {selectedCoord} works:
          </span>
          <p className="truncate sm:whitespace-normal leading-snug">{plainEnglish}</p>
        </div>
      )}
    </div>
  );
}
