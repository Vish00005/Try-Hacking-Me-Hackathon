import { useState } from 'react';
import { Check, Copy, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { formatQuestionsText } from '../utils/exportBrief';

const PRIORITY_STYLES = {
  high: 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]',
  medium: 'border-[#FED7AA] bg-[#FFF7ED] text-[#9A3412]',
  low: 'border-[#E5E5E0] bg-[#FAFAF8] text-[#5C5C57]',
};

export function QuestionsRisksTab({
  questions,
  risks,
  onUpdateQuestion,
  onDeleteQuestion,
  onAddQuestion,
}) {
  const [copiedId, setCopiedId] = useState(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [newQ, setNewQ] = useState('');
  const [newPriority, setNewPriority] = useState('high');

  const copySingle = async (q) => {
    await navigator.clipboard.writeText(q.question);
    setCopiedId(q.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const copyAll = async () => {
    await navigator.clipboard.writeText(formatQuestionsText(questions));
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 1800);
  };

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newQ.trim()) return;
    onAddQuestion({
      question: newQ.trim(),
      priority: newPriority,
      impactArea: 'Scope',
      rationale: 'Added during human review.',
    });
    setNewQ('');
  };

  const sortedQuestions = [...questions].sort((a, b) => {
    const rank = { high: 0, medium: 1, low: 2 };
    return (rank[a.priority] ?? 1) - (rank[b.priority] ?? 1);
  });

  return (
    <div className="space-y-6">
      {/* Prioritised Clarification Questions */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#141413]">
              Prioritised Clarification Questions ({questions.length})
            </h3>
            <p className="text-xs text-[#5C5C57]">
              Advisory priority based on scope, cost, dependency, and timeline impact.
            </p>
          </div>
          <button
            type="button"
            onClick={copyAll}
            className="inline-flex items-center gap-1.5 rounded border border-[#D6D6D0] bg-white px-3 py-1.5 text-xs font-medium text-[#141413] hover:border-[#141413]"
          >
            {copiedAll ? <Check className="h-3.5 w-3.5 text-[#166534]" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedAll ? 'Copied All' : 'Copy All Questions'}
          </button>
        </div>

        <div className="space-y-2.5">
          {sortedQuestions.map((q) => (
            <div
              key={q.id}
              className="rounded-md border border-[#E5E5E0] bg-white p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Question priority"
                    value={q.priority}
                    onChange={(e) => onUpdateQuestion(q.id, { priority: e.target.value })}
                    className={`rounded border px-2 py-0.5 font-mono text-[11px] uppercase focus:outline-none ${
                      PRIORITY_STYLES[q.priority] || PRIORITY_STYLES.medium
                    }`}
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                  <span className="font-mono text-[11px] text-[#8C8C85]">{q.impactArea}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => copySingle(q)}
                    className="inline-flex items-center gap-1 rounded border border-[#E5E5E0] px-2 py-0.5 text-[11px] text-[#5C5C57] hover:border-[#141413] hover:text-[#141413]"
                  >
                    {copiedId === q.id ? (
                      <>
                        <Check className="h-3 w-3 text-[#166534]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteQuestion(q.id)}
                    title="Delete question"
                    className="rounded p-1 text-[#8C8C85] hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={q.question}
                onChange={(e) => onUpdateQuestion(q.id, { question: e.target.value })}
                className="mt-2.5 w-full border-b border-transparent bg-transparent text-sm font-medium text-[#141413] focus:border-[#D6D6D0] focus:outline-none"
              />
              <p className="mt-1 text-xs text-[#5C5C57]">{q.rationale}</p>
            </div>
          ))}
        </div>

        {/* Add Custom Question */}
        <form onSubmit={handleAdd} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={newQ}
            onChange={(e) => setNewQ(e.target.value)}
            placeholder="Add a custom question for the client..."
            className="flex-1 rounded border border-[#D6D6D0] bg-white px-3 py-2 text-xs focus:border-[#141413] focus:outline-none"
          />
          <select
            value={newPriority}
            onChange={(e) => setNewPriority(e.target.value)}
            className="rounded border border-[#D6D6D0] bg-white px-2.5 py-2 font-mono text-xs focus:border-[#141413] focus:outline-none"
          >
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded bg-[#141413] px-3 py-2 text-xs font-medium text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </form>
      </section>

      {/* Project Risk Analysis */}
      <section className="space-y-3 border-t border-[#E5E5E0] pt-5">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[#5C5C57]" />
          <h3 className="text-sm font-semibold text-[#141413]">
            Project Risk Analysis ({risks?.length || 0})
          </h3>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {risks?.map((r) => (
            <div key={r.id} className="rounded-md border border-[#E5E5E0] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-[#8C8C85]">{r.type}</span>
                <span
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase ${
                    PRIORITY_STYLES[r.severity] || PRIORITY_STYLES.medium
                  }`}
                >
                  {r.severity} risk
                </span>
              </div>
              <h4 className="mt-2 text-sm font-medium text-[#141413]">{r.title}</h4>
              <p className="mt-1 text-xs leading-relaxed text-[#5C5C57]">{r.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
