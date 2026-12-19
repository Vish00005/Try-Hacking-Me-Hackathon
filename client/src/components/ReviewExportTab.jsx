import { useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, Copy, Download, FileText } from 'lucide-react';
import {
  exportBriefAsPdf,
  formatBriefAsMarkdown,
  formatQuestionsText,
} from '../utils/exportBrief';
import { decodePayload } from '../utils/clarification';

export function ReviewExportTab({
  analysis,
  originalText,
  approved,
  setApproved,
  reviewerName,
  setReviewerName,
  onImportClarifications,
}) {
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [copiedQuestions, setCopiedQuestions] = useState(false);
  const [responseCode, setResponseCode] = useState('');
  const [importError, setImportError] = useState('');
  const [copiedTasks, setCopiedTasks] = useState(false);

  const unresolvedContradictions =
    analysis.contradictions?.filter((c) => !c.resolved).length || 0;

  const markdownPreview = formatBriefAsMarkdown(analysis, originalText, reviewerName);
  const confirmedTasks = (analysis.findings || []).filter((f) => f.classification === 'confirmed').map((f) => ({ title: f.title, category: f.category, evidence: f.quote || undefined }));
  const pendingTasks = (analysis.findings || []).filter((f) => f.classification !== 'confirmed').map((f) => ({ title: f.title, status: f.classification, detail: f.explanation }));
  const taskMarkdown = `# Developer Task Breakdown\n\n## Confirmed deliverables\n${confirmedTasks.length ? confirmedTasks.map((t) => `- [ ] ${t.title}${t.evidence ? ` — Evidence: “${t.evidence}”` : ''}`).join('\n') : '- None confirmed'}\n\n## To be confirmed\n${pendingTasks.length ? pendingTasks.map((t) => `- ${t.title} (${t.status}) — To be confirmed`).join('\n') : '- None'}`;
  const taskJson = { project: analysis.brief.title, confirmedDeliverables: confirmedTasks, toBeConfirmed: pendingTasks };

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
        <div className="rounded border border-[#E5E5E0] bg-[#FAFAF8] p-3">
          <label className="block text-xs font-medium">Import client response link/code</label>
          <div className="mt-2 flex gap-2"><input value={responseCode} onChange={(e) => setResponseCode(e.target.value)} placeholder="Paste the response URL or encoded code" className="min-w-0 flex-1 rounded border border-[#D6D6D0] px-2 py-1.5 text-xs"/><button type="button" onClick={async () => { try { const value = responseCode.includes('?response=') ? new URL(responseCode).searchParams.get('response') : responseCode.trim(); await onImportClarifications(decodePayload(value)); setImportError(''); setResponseCode(''); } catch (err) { setImportError(err.message || 'Could not read that response.'); } }} className="rounded bg-[#141413] px-3 py-1.5 text-xs text-white">Import</button></div>
          {importError && <p className="mt-1 text-[11px] text-[#991B1B]">{importError}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button type="button" onClick={() => { const blob = new Blob([JSON.stringify(taskJson, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'briefready-task-breakdown.json'; a.click(); URL.revokeObjectURL(url); }} className="inline-flex items-center gap-1.5 rounded border border-[#D6D6D0] bg-white px-3.5 py-2 text-xs font-medium">Download Task JSON</button>
          <button type="button" onClick={async () => { await navigator.clipboard.writeText(taskMarkdown); setCopiedTasks(true); setTimeout(() => setCopiedTasks(false), 1800); }} className="inline-flex items-center gap-1.5 rounded border border-[#D6D6D0] bg-white px-3.5 py-2 text-xs font-medium">{copiedTasks ? 'Copied Task List' : 'Copy Task Markdown'}</button>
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
