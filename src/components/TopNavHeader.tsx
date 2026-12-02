import { Download, Plus, Table2 } from 'lucide-react';
import type { SidebarTab } from '../types/spreadsheet';

interface TopNavHeaderProps {
  activeSidebarTab: SidebarTab;
  onSelectSidebarTab: (tab: SidebarTab) => void;
  onFocusGrid: () => void;
  onExportCsv: () => void;
  onOpenNewSheet: () => void;
}

export function TopNavHeader({
  activeSidebarTab,
  onSelectSidebarTab,
  onFocusGrid,
  onExportCsv,
  onOpenNewSheet,
}: TopNavHeaderProps) {
  return (
    <header className="shrink-0 z-30 bg-[#0F172A] text-white border-b border-slate-800 px-4 lg:px-6 h-13 flex items-center justify-between gap-8">
      {/* Zone 1: Single-line Brand Wordmark */}
      <a
        href="#workspace"
        onClick={(e) => {
          e.preventDefault();
          onFocusGrid();
        }}
        className="flex items-center gap-2.5 text-white font-bold text-sm tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded-md"
      >
        <span className="w-7 h-7 rounded-md bg-indigo-600 text-white inline-flex items-center justify-center">
          <Table2 className="w-4 h-4" />
        </span>
        <span>TeamSheet AI</span>
      </a>

      {/* Zone 2: Clean single-line text navigation links */}
      <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-300">
        <button
          type="button"
          onClick={onFocusGrid}
          className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-4"
        >
          Spreadsheet
        </button>
        <button
          type="button"
          onClick={() => onSelectSidebarTab('team')}
          className={`transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-4 ${
            activeSidebarTab === 'team' ? 'text-white font-semibold underline' : 'hover:text-white'
          }`}
        >
          Team Roles
        </button>
        <button
          type="button"
          onClick={() => onSelectSidebarTab('audit')}
          className={`transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-4 ${
            activeSidebarTab === 'audit' ? 'text-white font-semibold underline' : 'hover:text-white'
          }`}
        >
          Audit Log
        </button>
        <button
          type="button"
          onClick={() => onSelectSidebarTab('insights')}
          className={`transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-4 ${
            activeSidebarTab === 'insights' ? 'text-white font-semibold underline' : 'hover:text-white'
          }`}
        >
          Insights
        </button>
        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-4"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>
      </nav>

      {/* Zone 3: Single Primary Action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenNewSheet}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Start New Sheet</span>
        </button>
      </div>
    </header>
  );
}
