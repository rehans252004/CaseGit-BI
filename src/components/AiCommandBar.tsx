import { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { AiActionFeedback, TeamMember } from '../types/spreadsheet';
import { QUICK_ACTION_PROMPTS } from '../data/initialSheet';
import { MemberAvatar } from './MemberAvatar';

interface AiCommandBarProps {
  isProcessing: boolean;
  errorMessage: string | null;
  lastFailedPrompt: string | null;
  onDismissError: () => void;
  lastFeedback: AiActionFeedback | null;
  onDismissFeedback: () => void;
  onRunPrompt: (prompt: string) => void;
  members: TeamMember[];
  activeActor: TeamMember;
  onSelectActor: (member: TeamMember) => void;
}

export function AiCommandBar({
  isProcessing,
  errorMessage,
  lastFailedPrompt,
  onDismissError,
  lastFeedback,
  onDismissFeedback,
  onRunPrompt,
  members,
  activeActor,
  onSelectActor,
}: AiCommandBarProps) {
  const [promptInput, setPromptInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = promptInput.trim();
    if (!trimmed || isProcessing) return;
    onRunPrompt(trimmed);
    setPromptInput('');
  };

  const handleQuickPrompt = (q: string) => {
    if (isProcessing) return;
    onRunPrompt(q);
  };

  return (
    <section aria-label="AI Command Bar" className="bg-white border-b border-slate-200 px-4 lg:px-6 py-2.5">
      <div className="space-y-2">
        {/* Sleek Unified Command Bar */}
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1 flex items-center bg-slate-50 border border-slate-200 focus-within:border-indigo-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-indigo-100 rounded-md transition-all">
            <div className="pl-3 pr-2 text-indigo-600 flex items-center shrink-0">
              {isProcessing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
            </div>
            <input
              ref={inputRef}
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              disabled={isProcessing}
              placeholder='Ask TeamSheet AI... e.g. "Add 18% GST column" or "Calculate net profit & margin %"'
              aria-label="Ask TeamSheet AI"
              className="w-full py-2 pr-3 bg-transparent text-xs sm:text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:opacity-60"
            />
            {promptInput && !isProcessing && (
              <button
                type="button"
                onClick={() => setPromptInput('')}
                aria-label="Clear prompt"
                className="p-1 mr-1 text-slate-400 hover:text-slate-600 rounded"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="acting-member" className="sr-only">
              Active teammate
            </label>
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md">
              <MemberAvatar member={activeActor} size="xs" />
              <select
                id="acting-member"
                value={activeActor.id}
                onChange={(e) => {
                  const found = members.find((m) => m.id === e.target.value);
                  if (found) onSelectActor(found);
                }}
                className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none pr-1"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={isProcessing || !promptInput.trim()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <span>{isProcessing ? 'Generating...' : 'Apply AI'}</span>
              {!isProcessing && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </form>

        {/* Compact Quick-Action Prompt Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto sheet-scroll pb-0.5">
          <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap shrink-0 mr-1">
            Try:
          </span>
          {QUICK_ACTION_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={isProcessing}
              onClick={() => handleQuickPrompt(q)}
              className="px-2.5 py-1 text-[11px] font-medium text-slate-600 bg-slate-50 hover:bg-indigo-50 hover:text-indigo-700 border border-slate-200 hover:border-indigo-200 rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Clean Error Banner with 1-Click Retry */}
        <AnimatePresence>
          {errorMessage && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
              className="flex items-center justify-between gap-3 px-3 py-2 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-800"
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="truncate">{errorMessage}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {lastFailedPrompt && (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => onRunPrompt(lastFailedPrompt)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded transition-colors"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Retry</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onDismissError}
                  aria-label="Dismiss error"
                  className="text-rose-500 hover:text-rose-800 p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Compact AI Action Result Strip */}
        <AnimatePresence>
          {lastFeedback && !errorMessage && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
              className="flex items-center justify-between gap-2 px-3 py-1.5 bg-emerald-50/70 border border-emerald-200/80 rounded-md text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="font-medium text-slate-900 truncate">{lastFeedback.summary}</span>
                {lastFeedback.formulaUsed && (
                  <span className="font-mono text-[11px] text-indigo-700 bg-white border border-indigo-200 px-1.5 py-0.5 rounded shrink-0">
                    {lastFeedback.formulaUsed}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onDismissFeedback}
                aria-label="Dismiss AI feedback"
                className="text-slate-400 hover:text-slate-700 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
