import type {
  AuditEntry,
  SheetInsights,
  SheetTemplate,
  SpreadsheetColumn,
  SpreadsheetRow,
  TeamMember,
} from '../types/spreadsheet';

export const INITIAL_TEAM_MEMBERS: TeamMember[] = [
  {
    id: 'm1',
    name: 'Mohammed Rehan',
    role: 'Team Lead · Finance & Strategy',
    initials: 'MR',
    avatarUrl: '/src/assets/images/avatar_rehan_1796221964911.jpg',
    accentColor: '#4F46E5',
  },
  {
    id: 'm2',
    name: 'Ananya Sharma',
    role: 'Product & Tech Lead',
    initials: 'AS',
    avatarUrl: '/src/assets/images/avatar_ananya_1796221964582.jpg',
    accentColor: '#059669',
  },
  {
    id: 'm3',
    name: 'Kabir Verma',
    role: 'Growth & Market Research',
    initials: 'KV',
    avatarUrl: '/src/assets/images/avatar_kabir_1796221964996.jpg',
    accentColor: '#0284C7',
  },
  {
    id: 'm4',
    name: 'Priya Nair',
    role: 'Operations & Pitch Deck',
    initials: 'PN',
    avatarUrl: '/src/assets/images/avatar_priya_1796221965198.jpg',
    accentColor: '#D97706',
  },
];

export const INITIAL_SHEET_TITLE = 'National B-Plan & Startup Budget Tracker';
export const INITIAL_SHEET_SUBTITLE = 'IIM-B Vista Finals · Seed Grant Allocation (₹97,000 Cap)';

export const INITIAL_COLUMNS: SpreadsheetColumn[] = [
  { key: 'col_A', letter: 'A', header: 'Task / Expense Item', format: 'text', width: '240px' },
  { key: 'col_B', letter: 'B', header: 'Assigned Member', format: 'member', width: '175px' },
  { key: 'col_C', letter: 'C', header: 'Category', format: 'text', width: '140px' },
  { key: 'col_D', letter: 'D', header: 'Estimated Cost (₹)', format: 'currency', width: '148px' },
  { key: 'col_E', letter: 'E', header: 'Actual Cost (₹)', format: 'currency', width: '140px' },
  { key: 'col_F', letter: 'F', header: 'Variance', format: 'currency', width: '124px' },
  { key: 'col_G', letter: 'G', header: 'Status', format: 'status', width: '136px' },
];

export const INITIAL_ROWS: SpreadsheetRow[] = [
  {
    id: 'r2',
    rowNumber: 2,
    cells: {
      col_A: { raw: 'MVP Cloud Hosting & Domain' },
      col_B: { raw: 'Ananya Sharma' },
      col_C: { raw: 'Tech Infra' },
      col_D: { raw: 15000 },
      col_E: { raw: 14200 },
      col_F: { raw: '=D2-E2', formula: '=D2-E2' },
      col_G: { raw: 'Verified' },
    },
  },
  {
    id: 'r3',
    rowNumber: 3,
    cells: {
      col_A: { raw: 'Campus User Survey & Focus Groups' },
      col_B: { raw: 'Kabir Verma' },
      col_C: { raw: 'Market Research' },
      col_D: { raw: 8000 },
      col_E: { raw: 7500 },
      col_F: { raw: '=D3-E3', formula: '=D3-E3' },
      col_G: { raw: 'Verified' },
    },
  },
  {
    id: 'r4',
    rowNumber: 4,
    cells: {
      col_A: { raw: 'Prototype Hardware & Sensor Kit' },
      col_B: { raw: 'Ananya Sharma' },
      col_C: { raw: 'Product R&D' },
      col_D: { raw: 22000 },
      col_E: { raw: 26400 },
      col_F: { raw: '=D4-E4', formula: '=D4-E4' },
      col_G: { raw: 'Over Budget' },
    },
  },
  {
    id: 'r5',
    rowNumber: 5,
    cells: {
      col_A: { raw: 'DPIIT & Trademark Filing Fees' },
      col_B: { raw: 'Mohammed Rehan' },
      col_C: { raw: 'Legal & Compliance' },
      col_D: { raw: 12500 },
      col_E: { raw: 12500 },
      col_F: { raw: '=D5-E5', formula: '=D5-E5' },
      col_G: { raw: 'Verified' },
    },
  },
  {
    id: 'r6',
    rowNumber: 6,
    cells: {
      col_A: { raw: 'Meta & LinkedIn Pilot Campaigns' },
      col_B: { raw: 'Kabir Verma' },
      col_C: { raw: 'Marketing' },
      col_D: { raw: 10000 },
      col_E: { raw: 13200 },
      col_F: { raw: '=D6-E6', formula: '=D6-E6' },
      col_G: { raw: 'Over Budget' },
    },
  },
  {
    id: 'r7',
    rowNumber: 7,
    cells: {
      col_A: { raw: 'Pitch Deck Design & Print Collaterals' },
      col_B: { raw: 'Priya Nair' },
      col_C: { raw: 'Pitch & Demo' },
      col_D: { raw: 6500 },
      col_E: { raw: 4800 },
      col_F: { raw: '=D7-E7', formula: '=D7-E7' },
      col_G: { raw: 'In Progress' },
    },
  },
  {
    id: 'r8',
    rowNumber: 8,
    cells: {
      col_A: { raw: 'Finals Travel & Lodging (4 Delegates)' },
      col_B: { raw: 'Priya Nair' },
      col_C: { raw: 'Logistics' },
      col_D: { raw: 18000 },
      col_E: { raw: 0 },
      col_F: { raw: '=D8-E8', formula: '=D8-E8' },
      col_G: { raw: 'Pending' },
    },
  },
  {
    id: 'r9',
    rowNumber: 9,
    cells: {
      col_A: { raw: 'Unit Economics & Mentor Review' },
      col_B: { raw: 'Mohammed Rehan' },
      col_C: { raw: 'Finance' },
      col_D: { raw: 5000 },
      col_E: { raw: 4500 },
      col_F: { raw: '=D9-E9', formula: '=D9-E9' },
      col_G: { raw: 'Verified' },
    },
  },
  {
    id: 'r10',
    rowNumber: 10,
    isSummary: true,
    cells: {
      col_A: { raw: 'Project Totals' },
      col_B: { raw: '' },
      col_C: { raw: '8 Line Items' },
      col_D: { raw: '=SUM(D2:D9)', formula: '=SUM(D2:D9)' },
      col_E: { raw: '=SUM(E2:E9)', formula: '=SUM(E2:E9)' },
      col_F: { raw: '=SUM(F2:F9)', formula: '=SUM(F2:F9)' },
      col_G: {
        raw: '=COUNTIF(G2:G9,"Verified")&" / 8 Verified"',
        formula: '=COUNTIF(G2:G9,"Verified")&" / 8 Verified"',
      },
    },
  },
];

export const INITIAL_AUDIT_LOG: AuditEntry[] = [
  {
    id: 'a1',
    actorId: 'm1',
    actorName: 'Mohammed Rehan',
    actorInitials: 'MR',
    actorAvatarUrl: '/src/assets/images/avatar_rehan_1796221964911.jpg',
    actionType: 'prompt',
    summary: 'Prompted: "Add variance column comparing Estimated vs Actual Cost"',
    formula: '=D2-E2',
    timestamp: '5 mins ago',
  },
  {
    id: 'a2',
    actorId: 'm2',
    actorName: 'Ananya Sharma',
    actorInitials: 'AS',
    actorAvatarUrl: '/src/assets/images/avatar_ananya_1796221964582.jpg',
    actionType: 'cell_edit',
    summary: 'Updated Actual Cost for Prototype Hardware & Sensor Kit to ₹26,400',
    cellRef: 'E4',
    timestamp: '14 mins ago',
  },
  {
    id: 'a3',
    actorId: 'm3',
    actorName: 'Kabir Verma',
    actorInitials: 'KV',
    actorAvatarUrl: '/src/assets/images/avatar_kabir_1796221964996.jpg',
    actionType: 'cell_edit',
    summary: 'Logged Meta & LinkedIn Pilot spend at ₹13,200 (Status: Over Budget)',
    cellRef: 'E6',
    timestamp: '29 mins ago',
  },
  {
    id: 'a4',
    actorId: 'm4',
    actorName: 'Priya Nair',
    actorInitials: 'PN',
    actorAvatarUrl: '/src/assets/images/avatar_priya_1796221965198.jpg',
    actionType: 'cell_edit',
    summary: 'Updated Pitch Deck Design progress spend to ₹4,800',
    cellRef: 'E7',
    timestamp: '1 hour ago',
  },
  {
    id: 'a5',
    actorId: 'm1',
    actorName: 'Mohammed Rehan',
    actorInitials: 'MR',
    actorAvatarUrl: '/src/assets/images/avatar_rehan_1796221964911.jpg',
    actionType: 'prompt',
    summary: 'Prompted: "Insert total summary formulas across columns D, E, and F"',
    formula: '=SUM(D2:D9)',
    timestamp: '2 hours ago',
  },
];

export const INITIAL_INSIGHTS: SheetInsights = {
  chartType: 'bar',
  chartTitle: 'Estimated vs. Actual Cost by Workstream',
  bullets: [
    'Total committed spend stands at ₹83,100 against a ₹97,000 budget, leaving ₹13,900 net headroom before travel booking.',
    'Product R&D (Ananya Sharma) and Marketing (Kabir Verma) account for ₹7,600 in combined cost overruns across 2 line items.',
    'Priya Nair holds ₹18,000 in pending travel logistics; finalizing rail/hostel quotes keeps total spend 14.3% under cap.',
  ],
};

export const QUICK_ACTION_PROMPTS = [
  'Calculate net profit & margin % for all rows',
  'Flag rows over budget in red & notify owner',
  'Summarize team progress & pending sections',
  'Generate a revenue vs. cost chart',
];

export const SHEET_TEMPLATES: SheetTemplate[] = [
  {
    id: 'bschool-case',
    name: 'B-School Case Study Model',
    subtitle: 'Market sizing, unit economics & 3-year projections',
    defaultTitle: 'FMCG Distribution Case Competition Model',
    defaultPrompt:
      'Build an 8-row B-School case financial tracker with channels, projected revenue, acquisition costs, net profit formulas, and status for a 4-member team.',
    recommendedColumns: ['Initiative / Channel', 'Owner', 'Segment', 'Projected Revenue', 'Cost', 'Net Profit', 'Status'],
  },
  {
    id: 'college-fest',
    name: 'College Fest / Hackathon Budget',
    subtitle: 'Sponsorships, stage ops, prizes & vendor tracking',
    defaultTitle: 'TechVista Annual Hackathon Budget Tracker',
    defaultPrompt:
      'Create an 8-row college hackathon budget tracking stage setup, cloud credits, catering, prize pool, marketing, and logistics with variance formulas.',
    recommendedColumns: ['Expense Item', 'Lead', 'Committee', 'Allocated (₹)', 'Spent (₹)', 'Remaining', 'Status'],
  },
  {
    id: 'startup-plan',
    name: 'Startup Financial Plan',
    subtitle: 'Runway, CAC/LTV, MVP build & burn rate',
    defaultTitle: 'CampusKart Pre-Seed Financial Plan',
    defaultPrompt:
      'Generate an 8-row student startup financial tracker covering MVP engineering, cloud infra, pilot marketing, legal incorporation, and monthly burn variance.',
    recommendedColumns: ['Workstream', 'Owner', 'Department', 'Budgeted (₹)', 'Actual (₹)', 'Variance', 'Status'],
  },
  {
    id: 'group-research',
    name: 'Group Research Tracker',
    subtitle: 'Lab equipment, survey incentives & deliverables',
    defaultTitle: 'Capstone Sustainability Field Study Tracker',
    defaultPrompt:
      'Build an 8-row undergraduate research project tracker covering dataset collection, field interviews, lab testing, equipment rental, and grant variance.',
    recommendedColumns: ['Deliverable / Item', 'Researcher', 'Phase', 'Grant Cap (₹)', 'Utilized (₹)', 'Balance', 'Status'],
  },
];
