import { useState } from 'react';
import { CheckSquare, Plus, Square, Trash2 } from 'lucide-react';

function TbcBadge({ value }) {
  if (!String(value || '').toLowerCase().includes('to be confirmed')) return null;
  return (
    <span className="rounded border border-[#D1D5DB] bg-[#F3F4F6] px-1.5 py-0.5 font-mono text-[10px] text-[#374151]">
      TBC
    </span>
  );
}

export function BriefChecklistTab({ brief, onUpdateBrief }) {
  const [newDeliverable, setNewDeliverable] = useState('');
  const [newDecision, setNewDecision] = useState('');
  const [newCheckItem, setNewCheckItem] = useState('');

  const updateField = (field, value) => {
    onUpdateBrief({ ...brief, [field]: value });
  };

  const addDeliverable = (e) => {
    e.preventDefault();
    if (!newDeliverable.trim()) return;
    updateField('confirmedDeliverables', [...brief.confirmedDeliverables, newDeliverable.trim()]);
    setNewDeliverable('');
  };

  const removeDeliverable = (idx) => {
    updateField(
      'confirmedDeliverables',
      brief.confirmedDeliverables.filter((_, i) => i !== idx)
    );
  };

  const addDecision = (e) => {
    e.preventDefault();
    if (!newDecision.trim()) return;
    updateField('openDecisions', [...brief.openDecisions, newDecision.trim()]);
    setNewDecision('');
  };

  const removeDecision = (idx) => {
    updateField(
      'openDecisions',
      brief.openDecisions.filter((_, i) => i !== idx)
    );
  };

  const toggleChecklist = (id) => {
    updateField(
      'checklist',
      brief.checklist.map((item) => (item.id === id ? { ...item, done: !item.done } : item))
    );
  };

  const updateChecklistText = (id, text) => {
    updateField(
      'checklist',
      brief.checklist.map((item) => (item.id === id ? { ...item, text } : item))
    );
  };

  const addChecklistItem = (e) => {
    e.preventDefault();
    if (!newCheckItem.trim()) return;
    updateField('checklist', [
      ...brief.checklist,
      { id: `chk-custom-${Date.now()}`, text: newCheckItem.trim(), done: false, confirmed: false },
    ]);
    setNewCheckItem('');
  };

  const removeChecklistItem = (id) => {
    updateField(
      'checklist',
      brief.checklist.filter((item) => item.id !== id)
    );
  };

  return (
    <div className="space-y-6">
      {/* Editable Brief Header & Overview */}
      <section className="rounded-md border border-[#E5E5E0] bg-white p-5 space-y-4">
        <div>
          <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-[#8C8C85]">
            Brief Title
          </label>
          <input
            type="text"
            value={brief.title}
            onChange={(e) => updateField('title', e.target.value)}
            className="w-full rounded border border-[#E5E5E0] bg-[#FAFAF8] px-3 py-2 text-sm font-semibold text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="font-mono text-[11px] uppercase tracking-wider text-[#8C8C85]">
              Scope & Objective Overview
            </label>
            <TbcBadge value={brief.overview} />
          </div>
          <textarea
            rows={3}
            value={brief.overview}
            onChange={(e) => updateField('overview', e.target.value)}
            className="w-full rounded border border-[#E5E5E0] bg-[#FAFAF8] px-3 py-2 text-xs leading-relaxed text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="font-mono text-[11px] uppercase tracking-wider text-[#8C8C85]">
                Target Users
              </label>
              <TbcBadge value={brief.targetUsers} />
            </div>
            <input
              type="text"
              value={brief.targetUsers}
              onChange={(e) => updateField('targetUsers', e.target.value)}
              className="w-full rounded border border-[#E5E5E0] bg-[#FAFAF8] px-3 py-1.5 text-xs text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="font-mono text-[11px] uppercase tracking-wider text-[#8C8C85]">
                Timeline / Deadline
              </label>
              <TbcBadge value={brief.timeline} />
            </div>
            <input
              type="text"
              value={brief.timeline}
              onChange={(e) => updateField('timeline', e.target.value)}
              className="w-full rounded border border-[#E5E5E0] bg-[#FAFAF8] px-3 py-1.5 text-xs text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="font-mono text-[11px] uppercase tracking-wider text-[#8C8C85]">
                Responsibilities
              </label>
              <TbcBadge value={brief.responsibilities} />
            </div>
            <input
              type="text"
              value={brief.responsibilities}
              onChange={(e) => updateField('responsibilities', e.target.value)}
              className="w-full rounded border border-[#E5E5E0] bg-[#FAFAF8] px-3 py-1.5 text-xs text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="font-mono text-[11px] uppercase tracking-wider text-[#8C8C85]">
                Acceptance Criteria
              </label>
              <TbcBadge value={brief.acceptanceCriteria} />
            </div>
            <input
              type="text"
              value={brief.acceptanceCriteria}
              onChange={(e) => updateField('acceptanceCriteria', e.target.value)}
              className="w-full rounded border border-[#E5E5E0] bg-[#FAFAF8] px-3 py-1.5 text-xs text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Confirmed Deliverables & Open Decisions */}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-md border border-[#E5E5E0] bg-white p-4">
          <h3 className="mb-3 font-mono text-[11px] uppercase tracking-wider text-[#166534]">
            Confirmed Deliverables
          </h3>
          <ul className="space-y-2">
            {brief.confirmedDeliverables.map((item, idx) => (
              <li key={idx} className="flex items-start justify-between gap-2 text-xs text-[#141413]">
                <span className="leading-relaxed">• {item}</span>
                <button
                  type="button"
                  onClick={() => removeDeliverable(idx)}
                  className="shrink-0 text-[#8C8C85] hover:text-[#991B1B]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
          <form onSubmit={addDeliverable} className="mt-3 flex gap-1.5">
            <input
              type="text"
              value={newDeliverable}
              onChange={(e) => setNewDeliverable(e.target.value)}
              placeholder="Add confirmed deliverable..."
              className="flex-1 rounded border border-[#E5E5E0] px-2.5 py-1 text-xs focus:border-[#141413] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded border border-[#D6D6D0] px-2 py-1 text-xs hover:border-[#141413]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </form>
        </section>

        <section className="rounded-md border border-[#E5E5E0] bg-white p-4">
          <h3 className="mb-3 font-mono text-[11px] uppercase tracking-wider text-[#5C5C57]">
            Open Scope Decisions (To Be Confirmed)
          </h3>
          <ul className="space-y-2">
            {brief.openDecisions.map((item, idx) => (
              <li key={idx} className="flex items-start justify-between gap-2 text-xs text-[#5C5C57]">
                <span className="leading-relaxed">• {item}</span>
                <button
                  type="button"
                  onClick={() => removeDecision(idx)}
                  className="shrink-0 text-[#8C8C85] hover:text-[#991B1B]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
          <form onSubmit={addDecision} className="mt-3 flex gap-1.5">
            <input
              type="text"
              value={newDecision}
              onChange={(e) => setNewDecision(e.target.value)}
              placeholder="Add open decision..."
              className="flex-1 rounded border border-[#E5E5E0] px-2.5 py-1 text-xs focus:border-[#141413] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded border border-[#D6D6D0] px-2 py-1 text-xs hover:border-[#141413]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </form>
        </section>
      </div>

      {/* Interactive Deliverables & Readiness Checklist */}
      <section className="rounded-md border border-[#E5E5E0] bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-mono text-[11px] uppercase tracking-wider text-[#5C5C57]">
              Deliverables & Readiness Checklist
            </h3>
            <p className="mt-0.5 text-[11px] text-[#8C8C85]">
              Auto-checked as findings are verified and confirmed.
            </p>
          </div>
          <span className="font-mono text-[11px] text-[#8C8C85]">
            {brief.checklist.filter((c) => c.done).length}/{brief.checklist.length} checked
          </span>
        </div>

        <div className="space-y-2">
          {brief.checklist.map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-2.5 rounded border border-[#F0F0EC] bg-[#FAFAF8] px-3 py-2"
            >
              <button
                type="button"
                onClick={() => toggleChecklist(item.id)}
                className="shrink-0 text-[#141413]"
                aria-label="Toggle checklist item"
              >
                {item.done ? (
                  <CheckSquare className="h-4 w-4 text-[#166534]" />
                ) : (
                  <Square className="h-4 w-4 text-[#8C8C85]" />
                )}
              </button>
              <input
                type="text"
                value={item.text}
                onChange={(e) => updateChecklistText(item.id, e.target.value)}
                className={`min-w-0 flex-1 bg-transparent text-xs focus:outline-none ${
                  item.done ? 'text-[#8C8C85] line-through' : 'text-[#141413]'
                }`}
              />
              <button
                type="button"
                onClick={() => removeChecklistItem(item.id)}
                className="shrink-0 text-[#8C8C85] hover:text-[#991B1B]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={addChecklistItem} className="mt-3 flex gap-2">
          <input
            type="text"
            value={newCheckItem}
            onChange={(e) => setNewCheckItem(e.target.value)}
            placeholder="Add checklist item..."
            className="min-w-0 flex-1 rounded border border-[#D6D6D0] px-3 py-1.5 text-xs focus:border-[#141413] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded bg-[#141413] px-3 py-1.5 text-xs font-medium text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </form>
      </section>
    </div>
  );
}
