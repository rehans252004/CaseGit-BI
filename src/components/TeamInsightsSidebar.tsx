import { useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  Check,
  Clock,
  History,
  PieChart,
  Send,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  AuditEntry,
  EvaluatedCell,
  SheetInsights,
  SidebarTab,
  SpreadsheetColumn,
  SpreadsheetRow,
  TeamMember,
} from '../types/spreadsheet';
import { MemberAvatar } from './MemberAvatar';

interface TeamInsightsSidebarProps {
  activeTab: SidebarTab;
  onChangeTab: (tab: SidebarTab) => void;
  members: TeamMember[];
  columns: SpreadsheetColumn[];
  rows: SpreadsheetRow[];
  evaluatedMap: Map<string, EvaluatedCell>;
  auditLog: AuditEntry[];
  insights: SheetInsights;
  onChangeChartType: (chartType: 'bar' | 'donut') => void;
  nudgedMembers: Record<string, string>;
  onSendNudge: (member: TeamMember, message: string) => void;
}

const CHART_PALETTE = [
  '#4F46E5',
  '#059669',
  '#0284C7',
  '#D97706',
  '#E11D48',
  '#7C3AED',
  '#0D9488',
  '#475569',
];

export function TeamInsightsSidebar({
  activeTab,
  onChangeTab,
  members,
  columns,
  rows,
  evaluatedMap,
  auditLog,
  insights,
  onChangeChartType,
  nudgedMembers,
  onSendNudge,
}: TeamInsightsSidebarProps) {
  const [nudgeTargetId, setNudgeTargetId] = useState<string | null>(null);
  const [nudgeDraft, setNudgeDraft] = useState('');
  const [auditFilter, setAuditFilter] = useState<'all' | 'prompt' | 'cell_edit'>('all');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const memberCol = useMemo(() => columns.find((c) => c.format === 'member'), [columns]);
  const statusCol = useMemo(() => columns.find((c) => c.format === 'status'), [columns]);
  const estCol = useMemo(
    () => columns.find((c) => c.format === 'currency' || c.format === 'number') ?? columns[3],
    [columns]
  );
  const actCol = useMemo(() => {
    const currencyCols = columns.filter((c) => c.format === 'currency' || c.format === 'number');
    return currencyCols[1] ?? columns[4];
  }, [columns]);

  const memberStats = useMemo(() => {
    const dataRows = rows.filter((r) => !r.isSummary);
    return members.map((member) => {
      const assignedRows = dataRows.filter((row) => {
        if (!memberCol) return false;
        const val = String(row.cells[memberCol.key]?.raw ?? '').trim().toLowerCase();
        return val === member.name.toLowerCase();
      });

      const verifiedCount = assignedRows.filter((row) => {
        if (!statusCol) return false;
        const st = String(row.cells[statusCol.key]?.raw ?? '').toLowerCase();
        return st.includes('verified') || st.includes('done') || st.includes('complete');
      }).length;

      const overBudgetCount = assignedRows.filter((row) => {
        if (row.flaggedRed) return true;
        if (!statusCol) return false;
        return String(row.cells[statusCol.key]?.raw ?? '').toLowerCase().includes('over');
      }).length;

      let totalActual = 0;
      for (const r of assignedRows) {
        if (actCol) {
          const av = evaluatedMap.get(`${actCol.letter}${r.rowNumber}`)?.value;
          totalActual += typeof av === 'number' ? av : Number(av) || 0;
        }
      }

      const completionPct =
        assignedRows.length > 0 ? Math.round((verifiedCount / assignedRows.length) * 100) : 0;

      const suggestedNudge =
        overBudgetCount > 0
          ? `Hi ${member.name.split(' ')[0]}, your assigned item is over budget. Please review vendor quotes and update actuals.`
          : assignedRows.length > verifiedCount
            ? `Hi ${member.name.split(' ')[0]}, please finalize your pending section so we can lock the team budget.`
            : `Great work ${member.name.split(' ')[0]} — all assigned rows are verified!`;

      return {
        member,
        assignedRows,
        verifiedCount,
        overBudgetCount,
        totalActual,
        completionPct,
        suggestedNudge,
      };
    });
  }, [members, rows, memberCol, statusCol, actCol, evaluatedMap]);

  const chartItems = useMemo(() => {
    const labelCol = columns[2] ?? columns[0];
    const dataRows = rows.filter((r) => !r.isSummary);
    return dataRows.map((row, idx) => {
      const label = String(row.cells[labelCol.key]?.raw ?? `Row ${row.rowNumber}`);
      const estRaw = estCol ? evaluatedMap.get(`${estCol.letter}${row.rowNumber}`)?.value : 0;
      const actRaw = actCol ? evaluatedMap.get(`${actCol.letter}${row.rowNumber}`)?.value : 0;
      const estimated =
        typeof estRaw === 'number' ? Math.max(0, estRaw) : Math.max(0, Number(estRaw) || 0);
      const actual =
        typeof actRaw === 'number' ? Math.max(0, actRaw) : Math.max(0, Number(actRaw) || 0);
      return {
        label,
        estimated,
        actual,
        color: CHART_PALETTE[idx % CHART_PALETTE.length],
      };
    });
  }, [columns, rows, estCol, actCol, evaluatedMap]);

  const maxChartValue = useMemo(
    () => Math.max(1, ...chartItems.flatMap((d) => [d.estimated, d.actual])),
    [chartItems]
  );

  const totalActualSum = useMemo(
    () => chartItems.reduce((acc, item) => acc + item.actual, 0),
    [chartItems]
  );

  const filteredAudit = useMemo(() => {
    if (auditFilter === 'all') return auditLog;
    return auditLog.filter((a) => a.actionType === auditFilter);
  }, [auditLog, auditFilter]);

  return (
    <aside
      aria-label="Team Leadership and Accountability Panel"
      className="bg-white flex flex-col h-full min-h-0"
    >
      {/* Clean 3-Tab Header */}
      <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50 shrink-0">
        <button
          type="button"
          onClick={() => onChangeTab('team')}
          className={`flex items-center justify-center gap-1.5 py-3 px-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'team'
              ? 'border-[#4F46E5] text-[#4F46E5] bg-white'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="w-3.5 h-3.5 shrink-0" />
          <span>Team Roles</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('audit')}
          className={`flex items-center justify-center gap-1.5 py-3 px-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'audit'
              ? 'border-[#4F46E5] text-[#4F46E5] bg-white'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <History className="w-3.5 h-3.5 shrink-0" />
          <span>Audit Log</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('insights')}
          className={`flex items-center justify-center gap-1.5 py-3 px-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'insights'
              ? 'border-[#4F46E5] text-[#4F46E5] bg-white'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5 shrink-0" />
          <span>Insights</span>
        </button>
      </div>

      {/* Independent Scroll Area */}
      <div className="p-4 flex-1 overflow-y-auto sheet-scroll">
        {activeTab === 'team' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-1">
              <div>
                <h2 className="text-xs font-bold text-slate-900">Team Accountability</h2>
                <p className="text-[11px] text-slate-500">Live row ownership & completion</p>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                {members.length} members
              </span>
            </div>

            <div className="divide-y divide-slate-200 border-t border-slate-200">
              {memberStats.map(
                ({
                  member,
                  assignedRows,
                  verifiedCount,
                  overBudgetCount,
                  totalActual,
                  completionPct,
                  suggestedNudge,
                }) => {
                  const isComposingNudge = nudgeTargetId === member.id;
                  const lastNudgedNote = nudgedMembers[member.id];

                  return (
                    <div key={member.id} className="py-3.5 first:pt-3 last:pb-1 space-y-2.5">
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <MemberAvatar member={member} size="md" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {member.name}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">{member.role}</p>
                          </div>
                        </div>

                        <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 shrink-0">
                          {completionPct}%
                        </span>
                      </div>

                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            overBudgetCount > 0
                              ? 'bg-amber-500'
                              : completionPct === 100
                                ? 'bg-[#059669]'
                                : 'bg-[#4F46E5]'
                          }`}
                          style={{ width: `${completionPct}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span>
                          {assignedRows.length} rows · {verifiedCount} verified
                          {overBudgetCount > 0 ? ` · ${overBudgetCount} over budget` : ''}
                        </span>
                        <span className="font-mono tabular-nums text-slate-700 font-medium">
                          ₹{Math.round(totalActual).toLocaleString('en-IN')} spent
                        </span>
                      </div>

                      {lastNudgedNote && !isComposingNudge && (
                        <div className="flex items-center gap-1.5 text-[11px] text-[#059669] bg-emerald-50 px-2.5 py-1.5 rounded-md border border-emerald-200/70">
                          <Check className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Nudged: {lastNudgedNote}</span>
                        </div>
                      )}

                      {isComposingNudge ? (
                        <div className="pt-1 space-y-2">
                          <textarea
                            rows={2}
                            value={nudgeDraft}
                            onChange={(e) => setNudgeDraft(e.target.value)}
                            aria-label={`Nudge message for ${member.name}`}
                            className="w-full text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-md p-2 focus:outline-none focus:border-indigo-500 focus:bg-white"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setNudgeTargetId(null)}
                              className="px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (!nudgeDraft.trim()) return;
                                onSendNudge(member, nudgeDraft.trim());
                                setNudgeTargetId(null);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded transition-colors"
                            >
                              <Send className="w-3 h-3" />
                              <span>Send Nudge</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setNudgeTargetId(member.id);
                            setNudgeDraft(suggestedNudge);
                          }}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100/80 border border-indigo-200/70 rounded-md transition-colors"
                        >
                          <Bell className="w-3.5 h-3.5" />
                          <span>Nudge / Assign via AI</span>
                        </button>
                      )}
                    </div>
                  );
                }
              )}
            </div>
          </div>
        )}

        {activeTab === 'audit' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-bold text-slate-900">Contribution Audit Log</h2>
                <p className="text-[11px] text-slate-500">Timestamped AI prompts & edits</p>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                {filteredAudit.length} events
              </span>
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
              {(
                [
                  { id: 'all', label: 'All Activity' },
                  { id: 'prompt', label: 'AI Prompts' },
                  { id: 'cell_edit', label: 'Cell Edits' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setAuditFilter(f.id)}
                  className={`flex-1 py-1 text-[11px] font-medium rounded transition-colors ${
                    auditFilter === f.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="divide-y divide-slate-200 border-t border-slate-200">
              {filteredAudit.map((entry) => (
                <div key={entry.id} className="py-3 flex items-start gap-2.5">
                  <MemberAvatar
                    member={{
                      name: entry.actorName,
                      initials: entry.actorInitials,
                      avatarUrl: entry.actorAvatarUrl,
                      accentColor: '#4F46E5',
                    }}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {entry.actorName}
                      </span>
                      <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {entry.timestamp}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{entry.summary}</p>
                    {(entry.formula || entry.cellRef) && (
                      <div className="flex items-center gap-2 pt-0.5">
                        {entry.cellRef && (
                          <span className="font-mono text-[11px] text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                            {entry.cellRef}
                          </span>
                        )}
                        {entry.formula && (
                          <span className="font-mono text-[11px] text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded truncate max-w-full">
                            {entry.formula}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'insights' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-xs font-bold text-slate-900 truncate">{insights.chartTitle}</h2>
                <p className="text-[11px] text-slate-500">Live data synced to formulas</p>
              </div>

              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md shrink-0">
                <button
                  type="button"
                  onClick={() => onChangeChartType('bar')}
                  aria-label="Bar chart view"
                  className={`p-1.5 rounded transition-colors ${
                    insights.chartType === 'bar'
                      ? 'bg-white text-indigo-600 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onChangeChartType('donut')}
                  aria-label="Donut chart view"
                  className={`p-1.5 rounded transition-colors ${
                    insights.chartType === 'donut'
                      ? 'bg-white text-indigo-600 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <PieChart className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {insights.chartType === 'bar' ? (
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/50 space-y-2.5">
                <div className="flex items-center justify-end gap-4 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 inline-block" />
                    {estCol?.header ?? 'Estimated'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-indigo-600 inline-block" />
                    {actCol?.header ?? 'Actual'}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {chartItems.map((item, idx) => {
                    const estPct = Math.round((item.estimated / maxChartValue) * 100);
                    const actPct = Math.round((item.actual / maxChartValue) * 100);
                    const over = item.actual > item.estimated;

                    return (
                      <div
                        key={`${item.label}-${idx}`}
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        className="space-y-1"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-medium text-slate-700 truncate max-w-[155px]">
                            {item.label}
                          </span>
                          <span className="font-mono tabular-nums text-slate-600">
                            ₹{item.actual.toLocaleString('en-IN')} / ₹
                            {item.estimated.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="space-y-1">
                          <div className="h-1.5 bg-slate-200/70 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-slate-400/70 rounded-full transition-all duration-300"
                              style={{ width: `${estPct}%` }}
                            />
                          </div>
                          <div className="h-1.5 bg-slate-200/70 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                over
                                  ? 'bg-rose-500'
                                  : hoveredIdx === idx
                                    ? 'bg-indigo-700'
                                    : 'bg-indigo-600'
                              }`}
                              style={{ width: `${actPct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-center py-1">
                  <svg viewBox="0 0 160 160" className="w-36 h-36">
                    {(() => {
                      const radius = 56;
                      const circumference = 2 * Math.PI * radius;
                      let offsetAcc = 0;
                      const nonZero = chartItems.filter((c) => c.actual > 0);
                      if (nonZero.length === 0 || totalActualSum <= 0) {
                        return (
                          <circle
                            cx="80"
                            cy="80"
                            r={radius}
                            fill="transparent"
                            stroke="#E2E8F0"
                            strokeWidth="22"
                          />
                        );
                      }
                      return nonZero.map((slice, i) => {
                        const fraction = slice.actual / totalActualSum;
                        const dash = fraction * circumference;
                        const gap = circumference - dash;
                        const currentOffset = -offsetAcc;
                        offsetAcc += dash;
                        return (
                          <circle
                            key={`${slice.label}-${i}`}
                            cx="80"
                            cy="80"
                            r={radius}
                            fill="transparent"
                            stroke={slice.color}
                            strokeWidth="22"
                            strokeDasharray={`${dash} ${gap}`}
                            strokeDashoffset={currentOffset}
                            transform="rotate(-90 80 80)"
                          />
                        );
                      });
                    })()}
                    <text
                      x="80"
                      y="76"
                      textAnchor="middle"
                      className="fill-slate-400 text-[10px] font-medium"
                    >
                      Total Spend
                    </text>
                    <text
                      x="80"
                      y="94"
                      textAnchor="middle"
                      className="fill-slate-900 font-mono text-[13px] font-semibold"
                    >
                      ₹{Math.round(totalActualSum).toLocaleString('en-IN')}
                    </text>
                  </svg>
                </div>

                <div className="grid grid-cols-1 gap-1.5">
                  {chartItems
                    .filter((c) => c.actual > 0)
                    .map((item, idx) => {
                      const share =
                        totalActualSum > 0 ? Math.round((item.actual / totalActualSum) * 100) : 0;
                      return (
                        <div
                          key={`${item.label}-legend-${idx}`}
                          className="flex items-center justify-between text-[11px]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-xs shrink-0"
                              style={{ backgroundColor: item.color }}
                            />
                            <span className="text-slate-700 truncate">{item.label}</span>
                          </div>
                          <span className="font-mono tabular-nums text-slate-600 shrink-0">
                            {share}% · ₹{item.actual.toLocaleString('en-IN')}
                          </span>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>AI Key Takeaways</span>
              </div>
              <ol className="divide-y divide-slate-200 border-t border-slate-200">
                {insights.bullets.slice(0, 3).map((bullet, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 py-2.5 text-xs text-slate-600 leading-relaxed">
                    <span className="font-mono text-[11px] font-semibold text-indigo-600 shrink-0 mt-0.5">
                      0{idx + 1}.
                    </span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
