import { useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, Copy, Download, FileText } from 'lucide-react';
import {
  exportBriefAsPdf,
  formatBriefAsMarkdown,
  formatQuestionsText,
} from '../utils/exportBrief';

export function ReviewExportTab({
  analysis,
  originalText,
  approved,
  setApproved,
  reviewerName,
  setReviewerName,
}) {
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [copiedQuestions, setCopiedQuestions] = useState(false);

  const unresolvedContradictions =
    analysis.contradictions?.filter((c) => !c.resolved).length || 0;

  const markdownPreview = formatBriefAsMarkdown(analysis, originalText, reviewerName);

  const handleCopyBrief = async () => {
    await navigator.clipboard.writeText(markdownPreview);
    setCopiedBrief(true);
    setTimeout(() => setCopiedBrief(false), 1800);
  };

  const handleCopyQuestions = async () => {
    await navigator.clipboard.writeText(formatQuestionsText(analysis.questions));
    setCopiedQuestions(true);
    setTimeout(() => setCopiedQuestions(false), 1800);
  };

  const handleDownloadPdf = () => {
    exportBriefAsPdf(analysis, originalText, reviewerName);
  };

  return (
    <div className="space-y-5">
      {/* Human Approval Gate */}
      <section className="rounded-md border border-[#E5E5E0] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#141413]">
              Human Review & Approval
            </h3>
            <p className="mt-0.5 text-xs text-[#5C5C57]">
              AI outputs are decision-support aids. Confirm your review before exporting or
              sharing with the client.
            </p>
          </div>
          {approved && (
            <span className="inline-flex items-center gap-1 rounded border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1 font-mono text-[11px] font-medium text-[#166534]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Approved
            </span>
          )}
        </div>

        {unresolvedContradictions > 0 && (
          <div className="flex items-center gap-2 rounded border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {unresolvedContradictions} potential contradiction(s) are still marked unresolved in
              the Findings tab.
            </span>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-[#8C8C85]">
              Reviewer Name (Optional)
            </label>
            <input
              type="text"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              placeholder="e.g. Alex Rivera"
              className="w-full rounded border border-[#D6D6D0] px-3 py-1.5 text-xs focus:border-[#141413] focus:outline-none"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 rounded border border-[#E5E5E0] bg-[#FAFAF8] p-3 text-xs leading-relaxed text-[#141413]">
          <input
            type="checkbox"
            checked={approved}
            onChange={(e) => setApproved(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-[#D6D6D0] accent-[#141413]"
          />
          <span>
            I have reviewed the findings, verified source quotes, and confirm that unresolved
            items remain explicitly marked <strong>"To be confirmed"</strong> before sharing.
          </span>
        </label>

        {/* Export Actions */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            disabled={!approved}
            onClick={handleDownloadPdf}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-[#141413] px-4 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35 sm:w-auto"
          >
            <Download className="h-3.5 w-3.5" />
            Download PDF
          </button>

          <button
            type="button"
            disabled={!approved}
            onClick={handleCopyBrief}
            className="inline-flex items-center gap-1.5 rounded border border-[#D6D6D0] bg-white px-3.5 py-2 text-xs font-medium text-[#141413] hover:border-[#141413] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {copiedBrief ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#166534]" />
                Copied Brief
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Complete Brief
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopyQuestions}
            className="inline-flex items-center gap-1.5 rounded border border-[#D6D6D0] bg-white px-3.5 py-2 text-xs font-medium text-[#141413] hover:border-[#141413]"
          >
            {copiedQuestions ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#166534]" />
                Copied Questions
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Client Questions
              </>
            )}
          </button>
        </div>

        <p className="text-[11px] text-[#8C8C85]">
          Note: PDF export is a convenience document for client alignment, not a legally binding
          scope contract.
        </p>
      </section>

      {/* Formatted Brief Preview */}
      <section className="rounded-md border border-[#E5E5E0] bg-white">
        <div className="flex items-center gap-2 border-b border-[#E5E5E0] px-4 py-2.5">
          <FileText className="h-3.5 w-3.5 text-[#8C8C85]" />
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#5C5C57]">
            Export Preview (Markdown)
          </span>
        </div>
        <pre className="max-h-[460px] overflow-auto p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-[#141413]">
          {markdownPreview}
        </pre>
      </section>
    </div>
  );
}
