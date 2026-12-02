import { useState } from 'react';
import { Loader2, Plus, Sparkles, Trash2, X, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { SheetTemplate, TeamMember } from '../types/spreadsheet';
import { SHEET_TEMPLATES } from '../data/initialSheet';
import { MemberAvatar } from './MemberAvatar';

interface NewTeamSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingMembers: TeamMember[];
  isGenerating: boolean;
  errorMessage: string | null;
  onGenerateSheet: (payload: {
    template: SheetTemplate;
    projectTitle: string;
    prompt: string;
    members: TeamMember[];
  }) => void;
}

const ACCENT_POOL = ['#4F46E5', '#059669', '#0284C7', '#D97706', '#7C3AED', '#E11D48'];

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'TM';
}

export function NewTeamSheetModal({
  isOpen,
  onClose,
  existingMembers,
  isGenerating,
  errorMessage,
  onGenerateSheet,
}: NewTeamSheetModalProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<SheetTemplate>(SHEET_TEMPLATES[0]);
  const [projectTitle, setProjectTitle] = useState(SHEET_TEMPLATES[0].defaultTitle);
  const [prompt, setPrompt] = useState(SHEET_TEMPLATES[0].defaultPrompt);
  const [members, setMembers] = useState<TeamMember[]>(existingMembers);
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('');

  const handleSelectTemplate = (tpl: SheetTemplate) => {
    setSelectedTemplate(tpl);
    setProjectTitle(tpl.defaultTitle);
    setPrompt(tpl.defaultPrompt);
  };

  const handleAddMember = () => {
    const trimmedName = newName.trim();
    if (!trimmedName) return;
    const member: TeamMember = {
      id: `m-${Date.now()}`,
      name: trimmedName,
      role: newRole.trim() || 'Team Contributor',
      initials: makeInitials(trimmedName),
      accentColor: ACCENT_POOL[members.length % ACCENT_POOL.length],
    };
    setMembers((prev) => [...prev, member]);
    setNewName('');
    setNewRole('');
  };

  const handleRemoveMember = (id: string) => {
    if (members.length <= 1) return;
    setMembers((prev) => prev.filter((m) => m.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isGenerating || !prompt.trim()) return;
    onGenerateSheet({
      template: selectedTemplate,
      projectTitle: projectTitle.trim() || selectedTemplate.defaultTitle,
      prompt: prompt.trim(),
      members,
    });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-sheet-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl"
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 id="new-sheet-modal-title" className="text-base font-bold text-slate-900">
                  Start New Team Sheet
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pick a student template, assign teammate roles, and generate real Excel formulas from one prompt.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={isGenerating}
                aria-label="Close modal"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto sheet-scroll p-6 space-y-5">
              {/* Step 1: Student Template Picker */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-900">
                  1. Choose Student Template
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SHEET_TEMPLATES.map((tpl) => {
                    const active = selectedTemplate.id === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleSelectTemplate(tpl)}
                        className={`text-left p-3 rounded-lg border transition-all ${
                          active
                            ? 'border-indigo-600 bg-indigo-50/60 ring-1 ring-indigo-600'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <p className="text-xs font-semibold text-slate-900">{tpl.name}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{tpl.subtitle}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Project Title */}
              <div className="space-y-1.5">
                <label htmlFor="new-sheet-title" className="block text-xs font-semibold text-slate-900">
                  2. Project Sheet Title
                </label>
                <input
                  id="new-sheet-title"
                  type="text"
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Step 3: Team Members & Roles */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-900">
                    3. Teammates & Roles
                  </label>
                  <span className="text-[11px] text-slate-500">{members.length} assigned</span>
                </div>

                <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                  {members.map((m) => (
                    <div key={m.id} className="px-3 py-2 bg-white flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MemberAvatar member={m} size="xs" />
                        <span className="text-xs font-medium text-slate-900 truncate">{m.name}</span>
                        <span className="text-[11px] text-slate-400">·</span>
                        <span className="text-[11px] text-slate-500 truncate">{m.role}</span>
                      </div>
                      {members.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(m.id)}
                          aria-label={`Remove ${m.name}`}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Add Teammate Inline */}
                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Teammate name (e.g. Rohan Mehta)"
                    aria-label="New teammate name"
                    className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    placeholder="Role (e.g. Sponsorship Lead)"
                    aria-label="New teammate role"
                    className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddMember}
                    disabled={!newName.trim()}
                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              {/* Step 4: Generation Prompt */}
              <div className="space-y-1.5">
                <label htmlFor="new-sheet-prompt" className="block text-xs font-semibold text-slate-900">
                  4. Auto-Generate Sheet Prompt
                </label>
                <textarea
                  id="new-sheet-prompt"
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:border-indigo-500 leading-relaxed"
                />
              </div>

              {errorMessage && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Modal Footer Actions */}
              <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isGenerating}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isGenerating || !prompt.trim()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 rounded-lg transition-colors"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Generating Sheet & Formulas...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Generate Team Sheet</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
