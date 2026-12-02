export type ColumnFormat = 'text' | 'member' | 'currency' | 'percent' | 'number' | 'status';

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  initials: string;
  avatarUrl?: string;
  accentColor: string;
}

export interface SpreadsheetColumn {
  key: string;
  letter: string;
  header: string;
  format: ColumnFormat;
  width?: string;
}

export interface CellData {
  raw: string | number;
  formula?: string;
  note?: string;
}

export interface SpreadsheetRow {
  id: string;
  rowNumber: number; // 1-based Excel row (data starts at 2)
  isSummary?: boolean;
  flaggedRed?: boolean;
  flagReason?: string;
  cells: Record<string, CellData>;
}

export interface EvaluatedCell {
  raw: string | number;
  formula?: string;
  value: string | number;
  displayValue: string;
  error?: string;
  isCalculated: boolean;
}

export interface AuditEntry {
  id: string;
  actorId: string;
  actorName: string;
  actorInitials: string;
  actorAvatarUrl?: string;
  actionType: 'prompt' | 'cell_edit' | 'nudge' | 'sheet_created' | 'row_added';
  summary: string;
  formula?: string;
  cellRef?: string;
  timestamp: string;
}

export interface SheetInsights {
  chartType: 'bar' | 'donut';
  chartTitle: string;
  bullets: string[];
}

export interface AiActionFeedback {
  prompt: string;
  summary: string;
  formulaUsed: string;
  formulaExplanation: string;
  appliedCount: number;
}

export interface SheetTemplate {
  id: string;
  name: string;
  subtitle: string;
  defaultTitle: string;
  defaultPrompt: string;
  recommendedColumns: string[];
}

export type SidebarTab = 'team' | 'audit' | 'insights';

export interface AiCommandNewColumn {
  header: string;
  format: ColumnFormat;
  formulaTemplate: string;
  summaryFormula?: string;
}

export interface AiCommandCellUpdate {
  rowNumber: number;
  colLetter: string;
  value: string;
  formula?: string;
}

export interface AiCommandNudge {
  memberName: string;
  message: string;
}

export interface AiCommandResponse {
  summary: string;
  formulaUsed: string;
  formulaExplanation: string;
  newColumns?: AiCommandNewColumn[];
  cellUpdates?: AiCommandCellUpdate[];
  flaggedRowNumbers?: number[];
  flagReason?: string;
  nudges?: AiCommandNudge[];
  switchInsightTab?: SidebarTab;
  chartType?: 'bar' | 'donut';
  chartTitle?: string;
  insights?: string[];
  addTotalRow?: boolean;
}

export interface AiGenerateSheetResponse {
  title: string;
  subtitle: string;
  columns: {
    header: string;
    format: ColumnFormat;
  }[];
  rows: {
    values: string[];
    isSummary?: boolean;
  }[];
  insights: string[];
  chartTitle: string;
}
