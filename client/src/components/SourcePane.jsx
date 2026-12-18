import { useState } from 'react';
import { Edit3, RefreshCw } from 'lucide-react';

function renderHighlightedText(text, activeQuote) {
  if (!activeQuote?.trim()) return <span>{text}</span>;
  const start = text.toLowerCase().indexOf(activeQuote.trim().toLowerCase());
  if (start < 0) return <span>{text}</span>;
  return <>{text.slice(0, start)}<mark className="rounded bg-[#FCE8A8] px-0.5 text-[#19243A]">{text.slice(start, start + activeQuote.trim().length)}</mark>{text.slice(start + activeQuote.trim().length)}</>;
}

const STATUS_LABEL = { covered: 'Clear', partial: 'Needs detail', missing: 'Not provided' };

export function SourcePane({ originalText, analysis, activeQuote, onSelectQuote, onReanalyzeRequest, reanalyzing }) {
  const { projectType, metrics, vagueTerms = [] } = analysis;
  const { completenessScore, completenessBreakdown = [] } = metrics;
  const [isEditingRequest, setIsEditingRequest] = useState(false);
  const [editedText, setEditedText] = useState(originalText);

  const handleSaveAndReanalyze = async () => {
    if (editedText.trim().length < 10) return;
    await onReanalyzeRequest(editedText.trim());
    setIsEditingRequest(false);
  };

  return (
    <aside className="space-y-3 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pr-1">
      <section className="overflow-hidden rounded-xl border border-[#DCE3ED] bg-white">
        <div className="flex items-center justify-between gap-2 border-b border-[#E8EDF3] px-4 py-3">
          <h2 className="text-sm font-semibold text-[#263750]">Original request</h2>
          <div className="flex items-center gap-2">
            {activeQuote && !isEditingRequest && <button type="button" onClick={() => onSelectQuote('')} className="text-xs text-[#60718A] hover:text-[#263750]">Clear highlight</button>}
            {!isEditingRequest && <button type="button" onClick={() => { setEditedText(originalText); setIsEditingRequest(true); }} className="inline-flex items-center gap-1 rounded-md border border-[#DCE3ED] px-2 py-1 text-xs font-medium text-[#445670] hover:bg-[#F5F8FC]"><Edit3 className="h-3 w-3" />Edit</button>}
          </div>
        </div>
        {isEditingRequest ? (
          <div className="space-y-2.5 p-3">
            <p className="text-xs leading-relaxed text-[#66758A]">Update the request, then check it again.</p>
            <textarea rows={6} value={editedText} onChange={(e) => setEditedText(e.target.value)} className="w-full rounded-lg border border-[#DCE3ED] bg-[#F8FAFC] p-3 text-sm leading-relaxed text-[#263750] focus:border-[#7893C4] focus:outline-none" />
            <div className="flex justify-end gap-2">
              <button type="button" disabled={reanalyzing} onClick={() => setIsEditingRequest(false)} className="rounded-md border border-[#DCE3ED] px-3 py-1.5 text-xs text-[#52627A]">Cancel</button>
              <button type="button" disabled={reanalyzing || editedText.trim().length < 10} onClick={handleSaveAndReanalyze} className="inline-flex items-center gap-1.5 rounded-md bg-[#31558F] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40"><RefreshCw className={`h-3 w-3 ${reanalyzing ? 'animate-spin' : ''}`} />{reanalyzing ? 'Checking…' : 'Save and check'}</button>
            </div>
          </div>
        ) : <div className="max-h-64 overflow-y-auto whitespace-pre-wrap px-4 py-3 text-sm leading-relaxed text-[#34445E]">{renderHighlightedText(originalText, activeQuote)}</div>}
      </section>

      <section className="rounded-xl border border-[#DCE3ED] bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#263750]">Project details</h2>
            <p className="mt-0.5 text-xs text-[#718096]">{projectType.label}</p>
          </div>
          <span className="text-lg font-semibold tabular-nums text-[#31558F]">{completenessScore}%</span>
        </div>
        <p className="mt-2 text-xs text-[#66758A]">of the key details are clear so far</p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#E9EEF5]" role="progressbar" aria-label="Project details clarified" aria-valuenow={completenessScore} aria-valuemin="0" aria-valuemax="100">
          <div className="h-full rounded-full bg-[#5578B6] transition-all" style={{ width: `${completenessScore}%` }} />
        </div>
        <details className="mt-3 border-t border-[#E8EDF3] pt-2.5">
          <summary className="cursor-pointer text-xs font-medium text-[#52627A]">See which details need an answer</summary>
          <div className="mt-2 space-y-2">
            {completenessBreakdown.map((item, index) => (
              <div key={`${item.category}-${index}`} className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#52627A]">{item.category}</span>
                <span className={`shrink-0 ${item.status === 'covered' ? 'text-[#277A64]' : item.status === 'partial' ? 'text-[#9B6A1D]' : 'text-[#7B8798]'}`}>{STATUS_LABEL[item.status] || 'Not provided'}</span>
              </div>
            ))}
          </div>
        </details>
        {vagueTerms.length > 0 && <details className="mt-2 border-t border-[#E8EDF3] pt-2.5">
          <summary className="cursor-pointer text-xs font-medium text-[#52627A]">Words that may need explaining ({vagueTerms.length})</summary>
          <div className="mt-2 space-y-2">
            {vagueTerms.map((term) => <button key={term.id} type="button" onClick={() => onSelectQuote(term.term)} className="block w-full rounded-lg bg-[#FBF6EA] px-2.5 py-2 text-left text-xs text-[#765825] hover:bg-[#F7EEDB]"><span className="font-semibold">“{term.term}”</span><span className="mt-0.5 block text-[#766C58]">{term.clarificationNeeded}</span></button>)}
          </div>
        </details>}
      </section>
    </aside>
  );
}
