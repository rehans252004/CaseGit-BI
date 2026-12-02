import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Clock,
  Filter,
  Flag,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type {
  EvaluatedCell,
  SpreadsheetColumn,
  SpreadsheetRow,
  TeamMember,
} from '../types/spreadsheet';
import { MemberAvatar } from './MemberAvatar';

interface SpreadsheetGridProps {
  columns: SpreadsheetColumn[];
  rows: SpreadsheetRow[];
  members: TeamMember[];
  evaluatedMap: Map<string, EvaluatedCell>;
  selectedCoord: string;
  onSelectCell: (coord: string) => void;
  onUpdateCell: (rowNumber: number, colKey: string, rawValue: string) => void;
  onAddRow: () => void;
  onClearFlags: () => void;
}

type StatusFilter = 'all' | 'over_budget' | 'verified' | 'pending';

const STATUS_OPTIONS = ['Verified', 'In Progress', 'Over Budget', 'Pending'];

export function SpreadsheetGrid({
  columns,
  rows,
  members,
  evaluatedMap,
  selectedCoord,
  onSelectCell,
  onUpdateCell,
  onAddRow,
  onClearFlags,
}: SpreadsheetGridProps) {
  const [editingCoord, setEditingCoord] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const memberByName = useMemo(() => {
    const map = new Map<string, TeamMember>();
    for (const m of members) {
      map.set(m.name.toLowerCase(), m);
    }
    return map;
  }, [members]);

  const selectedParsed = useMemo(() => {
    const m = selectedCoord.match(/^([A-Z]+)(\d+)$/i);
    return m ? { colLetter: m[1].toUpperCase(), rowNumber: parseInt(m[2], 10) } : null;
  }, [selectedCoord]);

  const anyFlagged = useMemo(() => rows.some((r) => r.flaggedRed), [rows]);

  const statusColKey = useMemo(
    () => columns.find((c) => c.format === 'status')?.key ?? 'col_G',
    [columns]
  );

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      if (row.isSummary) return true;

      if (statusFilter !== 'all') {
        const statusRaw = String(row.cells[statusColKey]?.raw ?? '').toLowerCase();
        if (statusFilter === 'over_budget' && !statusRaw.includes('over') && !row.flaggedRed) {
          return false;
        }
        if (
          statusFilter === 'verified' &&
          !statusRaw.includes('verified') &&
          !statusRaw.includes('done') &&
          !statusRaw.includes('complete')
        ) {
          return false;
        }
        if (
          statusFilter === 'pending' &&
          !statusRaw.includes('pending') &&
          !statusRaw.includes('progress')
        ) {
          return false;
        }
      }

      if (!q) return true;
      return columns.some((col) => {
        const coord = `${col.letter}${row.rowNumber}`;
        const evalVal = evaluatedMap.get(coord)?.displayValue ?? '';
        const rawVal = String(row.cells[col.key]?.raw ?? '');
        return evalVal.toLowerCase().includes(q) || rawVal.toLowerCase().includes(q);
      });
    });
  }, [rows, searchQuery, statusFilter, columns, evaluatedMap, statusColKey]);

  const dataRowCount = filteredRows.filter((r) => !r.isSummary).length;

  const startEditing = (coord: string, row: SpreadsheetRow, col: SpreadsheetColumn) => {
    const cell = row.cells[col.key];
    const initial = cell?.formula ?? String(cell?.raw ?? '');
    setEditingCoord(coord);
    setEditDraft(initial);
  };

  const commitEdit = (rowNumber: number, colKey: string) => {
    onUpdateCell(rowNumber, colKey, editDraft);
    setEditingCoord(null);
  };

  const handleGridKeyDown = (e: React.KeyboardEvent) => {
    if (editingCoord) return;
    if (!selectedParsed) return;

    const colIdx = columns.findIndex((c) => c.letter === selectedParsed.colLetter);
    const rowIdx = filteredRows.findIndex((r) => r.rowNumber === selectedParsed.rowNumber);
    if (colIdx === -1 || rowIdx === -1) return;

    if (e.key === 'ArrowRight' || e.key === 'Tab') {
      e.preventDefault();
      const nextCol = columns[Math.min(columns.length - 1, colIdx + 1)];
      onSelectCell(`${nextCol.letter}${selectedParsed.rowNumber}`);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prevCol = columns[Math.max(0, colIdx - 1)];
      onSelectCell(`${prevCol.letter}${selectedParsed.rowNumber}`);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextRow = filteredRows[Math.min(filteredRows.length - 1, rowIdx + 1)];
      onSelectCell(`${selectedParsed.colLetter}${nextRow.rowNumber}`);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevRow = filteredRows[Math.max(0, rowIdx - 1)];
      onSelectCell(`${selectedParsed.colLetter}${prevRow.rowNumber}`);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const col = columns[colIdx];
      const row = filteredRows[rowIdx];
      startEditing(`${col.letter}${row.rowNumber}`, row, col);
    }
  };

  const renderStatusCell = (text: string) => {
    const lower = text.toLowerCase();
    if (lower.includes('over')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200/80 whitespace-nowrap">
          <AlertTriangle className="w-3 h-3 shrink-0" />
          <span>{text}</span>
        </span>
      );
    }
    if (
      lower.includes('verified') ||
      lower.includes('complete') ||
      lower.includes('done') ||
      lower.includes('on track')
    ) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-[#059669] border border-emerald-200/80 whitespace-nowrap">
          <CheckCircle2 className="w-3 h-3 shrink-0" />
          <span>{text}</span>
        </span>
      );
    }
    if (lower.includes('progress')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/80 whitespace-nowrap">
          <Clock className="w-3 h-3 shrink-0" />
          <span>{text}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">
        <CircleDashed className="w-3 h-3 shrink-0" />
        <span>{text || 'Pending'}</span>
      </span>
    );
  };

  return (
    <div
      tabIndex={0}
      onKeyDown={handleGridKeyDown}
      className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col focus:outline-none shadow-xs"
    >
      {/* Clean Filter & Row Action Toolbar */}
      <div className="px-3.5 py-2.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search rows or teammates..."
              aria-label="Filter spreadsheet rows"
              className="pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-indigo-400 w-44 sm:w-52"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div
            className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-md"
            role="group"
            aria-label="Status filter"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'over_budget', label: 'Over Budget' },
                { id: 'verified', label: 'Verified' },
                { id: 'pending', label: 'Pending' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {anyFlagged && (
            <button
              type="button"
              onClick={onClearFlags}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Flag className="w-3 h-3" />
              <span>Clear Flags</span>
            </button>
          )}
          <button
            type="button"
            onClick={onAddRow}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Row</span>
          </button>
        </div>
      </div>

      {/* Excel-Style Spreadsheet Table */}
      <div className="overflow-x-auto sheet-scroll">
        <table className="w-full border-collapse text-left">
          <thead>
            {/* Column Letters Row (A, B, C...) */}
            <tr className="bg-slate-100 border-b border-slate-200 select-none">
              <th className="w-11 min-w-[44px] border-r border-slate-200 text-center font-mono text-[11px] font-medium text-slate-400 py-1">
                #
              </th>
              {columns.map((col) => {
                const isActiveCol = selectedParsed?.colLetter === col.letter;
                return (
                  <th
                    key={col.key}
                    style={{ minWidth: col.width ?? '130px' }}
                    className={`border-r border-slate-200 last:border-r-0 text-center font-mono text-[11px] font-semibold py-1 transition-colors ${
                      isActiveCol ? 'bg-indigo-100/70 text-indigo-700' : 'text-slate-500'
                    }`}
                  >
                    {col.letter}
                  </th>
                );
              })}
            </tr>

            {/* Row 1: Deep Navy (#0F172A) Table Header */}
            <tr className="bg-[#0F172A] text-white border-b border-slate-800">
              <td className="w-11 min-w-[44px] border-r border-slate-800 text-center font-mono text-[11px] font-semibold text-slate-400 py-2.5 bg-slate-900">
                1
              </td>
              {columns.map((col) => {
                const isNumericCol =
                  col.format === 'currency' || col.format === 'percent' || col.format === 'number';
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`border-r border-slate-800 last:border-r-0 px-3.5 py-2.5 text-xs font-semibold text-white whitespace-nowrap ${
                      isNumericCol ? 'text-right' : 'text-left'
                    }`}
                  >
                    {col.header}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200">
            {dataRowCount === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} className="py-14 px-6 text-center">
                  <div className="inline-flex flex-col items-center gap-2 max-w-sm">
                    <Filter className="w-5 h-5 text-slate-400" />
                    <p className="text-sm font-semibold text-slate-800">No matching rows</p>
                    <p className="text-xs text-slate-500">
                      Clear your search query or reset the status filter to view all items.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setStatusFilter('all');
                      }}
                      className="mt-1 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-md transition-colors"
                    >
                      Reset Filters
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => {
                const isSelectedRow = selectedParsed?.rowNumber === row.rowNumber;
                const isSummary = Boolean(row.isSummary);
                const isFlagged = Boolean(row.flaggedRed) && !isSummary;

                return (
                  <tr
                    key={row.id}
                    className={`group transition-colors ${
                      isSummary
                        ? 'bg-slate-50 font-semibold border-t-2 border-t-slate-300'
                        : isFlagged
                          ? 'bg-rose-50/85 hover:bg-rose-50'
                          : 'bg-white hover:bg-slate-50/80'
                    }`}
                  >
                    <td
                      className={`border-r border-slate-200 text-center font-mono text-[11px] py-2.5 select-none ${
                        isSelectedRow
                          ? 'bg-indigo-50 text-indigo-700 font-semibold'
                          : isFlagged
                            ? 'bg-rose-100/70 text-rose-700 font-semibold'
                            : 'bg-slate-50/80 text-slate-400'
                      }`}
                    >
                      {row.rowNumber}
                    </td>

                    {columns.map((col, colIdx) => {
                      const coord = `${col.letter}${row.rowNumber}`;
                      const evaluated = evaluatedMap.get(coord);
                      const isSelected = selectedCoord === coord;
                      const isEditing = editingCoord === coord;
                      const isNumericCol =
                        col.format === 'currency' ||
                        col.format === 'percent' ||
                        col.format === 'number';

                      const displayVal = evaluated?.displayValue ?? '';
                      const numericVal =
                        typeof evaluated?.value === 'number'
                          ? evaluated.value
                          : Number(evaluated?.value);
                      const isNegativeNumber =
                        isNumericCol && !Number.isNaN(numericVal) && numericVal < 0;
                      const isPositiveVariance =
                        col.header.toLowerCase().includes('variance') &&
                        !isSummary &&
                        !Number.isNaN(numericVal) &&
                        numericVal > 0;

                      return (
                        <td
                          key={coord}
                          onClick={() => onSelectCell(coord)}
                          onDoubleClick={() => startEditing(coord, row, col)}
                          className={`relative border-r border-slate-200 last:border-r-0 px-3.5 py-2.5 text-[13px] transition-colors cursor-cell ${
                            isNumericCol ? 'text-right font-mono tabular-nums' : 'text-left'
                          } ${
                            isSelected
                              ? 'ring-2 ring-inset ring-[#4F46E5] bg-indigo-50/30 z-10'
                              : ''
                          }`}
                        >
                          {isEditing ? (
                            col.format === 'member' ? (
                              <select
                                autoFocus
                                value={editDraft}
                                onChange={(e) => {
                                  onUpdateCell(row.rowNumber, col.key, e.target.value);
                                  setEditingCoord(null);
                                }}
                                onBlur={() => setEditingCoord(null)}
                                className="w-full bg-white text-xs text-slate-900 border border-indigo-500 rounded px-1.5 py-1 focus:outline-none"
                              >
                                <option value="">Unassigned</option>
                                {members.map((m) => (
                                  <option key={m.id} value={m.name}>
                                    {m.name}
                                  </option>
                                ))}
                              </select>
                            ) : col.format === 'status' ? (
                              <select
                                autoFocus
                                value={editDraft}
                                onChange={(e) => {
                                  onUpdateCell(row.rowNumber, col.key, e.target.value);
                                  setEditingCoord(null);
                                }}
                                onBlur={() => setEditingCoord(null)}
                                className="w-full bg-white text-xs text-slate-900 border border-indigo-500 rounded px-1.5 py-1 focus:outline-none"
                              >
                                {STATUS_OPTIONS.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                autoFocus
                                type="text"
                                value={editDraft}
                                onChange={(e) => setEditDraft(e.target.value)}
                                onBlur={() => commitEdit(row.rowNumber, col.key)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    commitEdit(row.rowNumber, col.key);
                                  } else if (e.key === 'Escape') {
                                    setEditingCoord(null);
                                  }
                                }}
                                className={`w-full bg-white text-xs text-slate-900 border border-indigo-500 rounded px-1.5 py-1 focus:outline-none ${
                                  isNumericCol ? 'text-right font-mono' : ''
                                }`}
                              />
                            )
                          ) : col.format === 'member' ? (
                            displayVal ? (
                              <div className="flex items-center gap-2 min-w-0">
                                <MemberAvatar
                                  member={memberByName.get(displayVal.toLowerCase())}
                                  size="xs"
                                />
                                <span className="text-xs font-medium text-slate-800 truncate">
                                  {displayVal}
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )
                          ) : col.format === 'status' && !isSummary ? (
                            renderStatusCell(displayVal)
                          ) : (
                            <div
                              className={`flex items-center gap-1.5 ${
                                isNumericCol ? 'justify-end' : 'justify-between'
                              }`}
                            >
                              {colIdx === 0 && isFlagged && (
                                <Flag
                                  className="w-3.5 h-3.5 text-rose-600 shrink-0"
                                  aria-label="Flagged over budget"
                                />
                              )}
                              <span
                                className={`truncate ${
                                  isNegativeNumber
                                    ? 'text-rose-700 font-semibold'
                                    : isPositiveVariance
                                      ? 'text-[#059669] font-medium'
                                      : isSummary
                                        ? 'text-slate-900 font-semibold'
                                        : 'text-slate-800'
                                }`}
                              >
                                {displayVal || (isSummary ? '' : '—')}
                              </span>
                              {evaluated?.isCalculated && (
                                <span
                                  className="font-mono text-[10px] text-indigo-500 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                                  title={`Formula: ${evaluated.formula}`}
                                >
                                  fx
                                </span>
                              )}
                            </div>
                          )}

                          {/* Active Cell Excel Fill-Handle Square */}
                          {isSelected && !isEditing && (
                            <span
                              aria-hidden="true"
                              className="absolute bottom-0 right-0 w-1.5 h-1.5 bg-[#4F46E5]"
                            />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Subtle Helper Bar */}
      <div className="px-3.5 py-2 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>
          Use arrow keys to navigate · Press Enter or double-click any cell to edit · Formulas recalculate live
        </span>
        <span className="font-mono tabular-nums text-slate-600">
          {rows.filter((r) => !r.isSummary).length} items · {columns.length} columns
        </span>
      </div>
    </div>
  );
}
