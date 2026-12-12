import { useState } from 'react';
import { AlertCircle, CheckCircle2, Edit3, HelpCircle, RefreshCw, Sparkles } from 'lucide-react';

function renderHighlightedText(text, activeQuote) {
  if (!activeQuote || !activeQuote.trim()) {
    return <span>{text}</span>;
  }

  const needle = activeQuote.trim();
  const idx = text.toLowerCase().indexOf(needle.toLowerCase());
  if (idx === -1) {
    return <span>{text}</span>;
  }

  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + needle.length);
  const after = text.slice(idx + needle.length);

  return (
    <>
      <span>{before}</span>
      <mark className="rounded-xs bg-[#FEF08A] px-0.5 text-[#141413] underline decoration-[#141413] decoration-2 underline-offset-2">
        {match}
      </mark>
      <span>{after}</span>
    </>
  );
}

export function SourcePane({
  originalText,
  analysis,
  activeQuote,
  onSelectQuote,
  onReanalyzeRequest,
  reanalyzing,
}) {
  const { projectType, metrics, vagueTerms } = analysis;
  const { completenessScore, aiConfidence, completenessBreakdown, evidenceVerification } = metrics;

  const [isEditingRequest, setIsEditingRequest] = useState(false);
  const [editedText, setEditedText] = useState(originalText);

  const handleStartEdit = () => {
    setEditedText(originalText);
    setIsEditingRequest(true);
  };

  const handleSaveAndReanalyze = async () => {
    if (editedText.trim().length < 10) return;
    await onReanalyzeRequest(editedText.trim());
    setIsEditingRequest(false);
  };

  return (
    <aside className="space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pr-1">
      {/* 1. Original Request Preserved (with Edit & Re-check) */}
      <section className="rounded-md border border-[#E5E5E0] bg-white">
        <div className="flex items-center justify-between border-b border-[#E5E5E0] px-4 py-2.5">
          <h2 className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#5C5C57]">
            Original Request
          </h2>
          <div className="flex items-center gap-2">
            {activeQuote && !isEditingRequest && (
              <button
                type="button"
                onClick={() => onSelectQuote('')}
                className="font-mono text-[11px] text-[#8C8C85] hover:text-[#141413]"
              >
                Clear highlight
              </button>
            )}
            {!isEditingRequest && (
              <button
                type="button"
                onClick={handleStartEdit}
                className="inline-flex items-center gap-1 rounded border border-[#E5E5E0] bg-[#FAFAF8] px-2 py-0.5 font-mono text-[11px] text-[#141413] hover:border-[#141413]"
              >
                <Edit3 className="h-3 w-3" />
                Edit & Re-check
              </button>
            )}
          </div>
        </div>

        {isEditingRequest ? (
          <div className="p-3 space-y-2.5">
            <p className="text-[11px] text-[#5C5C57]">
              Add missing details or clarify wording below, then save to re-check findings and
              regenerate the brief.
            </p>
            <textarea
              rows={6}
              value={editedText}
              onChange={(e) => setEditedText(e.target.value)}
              className="w-full rounded border border-[#D6D6D0] bg-[#FAFAF8] p-2.5 text-sm leading-relaxed text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={reanalyzing}
                onClick={() => setIsEditingRequest(false)}
                className="rounded border border-[#D6D6D0] px-3 py-1 text-xs text-[#5C5C57] hover:border-[#141413]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={reanalyzing || editedText.trim().length < 10}
                onClick={handleSaveAndReanalyze}
                className="inline-flex items-center gap-1.5 rounded bg-[#141413] px-3 py-1 text-xs font-medium text-white disabled:opacity-40"
              >
                <RefreshCw className={`h-3 w-3 ${reanalyzing ? 'animate-spin' : ''}`} />
                {reanalyzing ? 'Re-checking...' : 'Save & Re-analyse'}
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 text-sm leading-relaxed whitespace-pre-wrap text-[#141413]">
            {renderHighlightedText(originalText, activeQuote)}
          </div>
        )}
      </section>

      {/* 2. Detected Project Type (AI Interpretation) */}
      <section className="rounded-md border border-[#E5E5E0] bg-white p-4">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#8C8C85]">
            Detected Project Type
          </span>
          <span className="inline-flex items-center gap-1 rounded border border-[#E5E5E0] bg-[#FAFAF8] px-2 py-0.5 font-mono text-[10px] text-[#5C5C57]">
            <Sparkles className="h-2.5 w-2.5" />
            AI Interpretation
          </span>
        </div>
        <p className="text-sm font-semibold text-[#141413]">{projectType.label}</p>
        <p className="mt-1 text-xs leading-relaxed text-[#5C5C57]">{projectType.rationale}</p>
      </section>

      {/* 3. Completeness & Confidence Indicators */}
      <section className="rounded-md border border-[#E5E5E0] bg-white p-4 space-y-4">
        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#8C8C85]">
              Completeness Coverage
            </span>
            <span className="font-mono text-sm font-semibold text-[#141413]">
              {completenessScore}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFEFEA]">
            <div
              className="h-full bg-[#141413] transition-all duration-300"
              style={{ width: `${completenessScore}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-[#8C8C85]">
            Updates live as you confirm findings or re-analyse the request.
          </p>

          {completenessBreakdown?.length > 0 && (
            <div className="mt-3 space-y-1.5 border-t border-[#F0F0EC] pt-2.5">
              {completenessBreakdown.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs">
                  <span className="text-[#5C5C57]">{item.category}</span>
                  <span
                    className={`font-mono text-[10px] uppercase ${
                      item.status === 'covered'
                        ? 'text-[#166534]'
                        : item.status === 'partial'
                          ? 'text-[#9A3412]'
                          : 'text-[#8C8C85]'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-[#E5E5E0] pt-3">
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#8C8C85]">
              AI Confidence
            </span>
            <span className="font-mono text-xs font-medium text-[#141413]">{aiConfidence}%</span>
          </div>
          <p className="mt-1 text-[11px] text-[#8C8C85]">
            Advisory uncertainty aid, not a probability of truth.
          </p>
        </div>

        {evidenceVerification && (
          <div className="border-t border-[#E5E5E0] pt-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#8C8C85]">
                Source Quote Check
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#166534]">
                <CheckCircle2 className="h-3 w-3" />
                {evidenceVerification.verifiedQuotes}/{evidenceVerification.totalQuotedFindings} verified
              </span>
            </div>
            {evidenceVerification.downgradedCount > 0 && (
              <p className="mt-1 flex items-center gap-1 text-[11px] text-[#9A3412]">
                <AlertCircle className="h-3 w-3 shrink-0" />
                {evidenceVerification.downgradedCount} unverified item(s) downgraded for review.
              </p>
            )}
          </div>
        )}
      </section>

      {/* 4. Vague Language Detected */}
      {vagueTerms?.length > 0 && (
        <section className="rounded-md border border-[#E5E5E0] bg-white p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#8C8C85]">
              Vague Wording Flagged ({vagueTerms.length})
            </span>
            <HelpCircle className="h-3.5 w-3.5 text-[#8C8C85]" />
          </div>
          <div className="space-y-2.5">
            {vagueTerms.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onSelectQuote(v.term)}
                className="w-full rounded border border-[#FED7AA] bg-[#FFF7ED]/60 p-2.5 text-left transition-colors hover:border-[#9A3412]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-medium text-[#9A3412]">"{v.term}"</span>
                  <span className="font-mono text-[10px] text-[#8C8C85]">Locate</span>
                </div>
                <p className="mt-1 text-xs text-[#5C5C57]">{v.clarificationNeeded}</p>
              </button>
            ))}
          </div>
        </section>
      )}
    </aside>
  );
}
