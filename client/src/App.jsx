import { useEffect, useState } from 'react';
import { apiUrl } from './utils/api';
import { Header } from './components/Header';
import { IntakeView } from './components/IntakeView';
import { SourcePane } from './components/SourcePane';
import { FindingsTab } from './components/FindingsTab';
import { QuestionsRisksTab } from './components/QuestionsRisksTab';
import { BriefChecklistTab } from './components/BriefChecklistTab';
import { ReviewExportTab } from './components/ReviewExportTab';
import { ClarificationPage } from './components/ClarificationPage';
import { encodePayload, decodePayload } from './utils/clarification';

const FALLBACK_SAMPLES = [
  {
    id: 'ecommerce-asap',
    label: 'Modern E-Commerce Site',
    text: 'Build a modern e-commerce website ASAP. It needs to be simple, fast, and user-friendly for our customers to browse products and buy online.',
  },
];

const TABS = [
  { id: 'findings', label: 'What we found' },
  { id: 'questions', label: 'Questions for client' },
  { id: 'brief', label: 'Project brief' },
  { id: 'export', label: 'Approve & export' },
];

export default function App() {
  const [requestText, setRequestText] = useState('');
  const [originalText, setOriginalText] = useState('');
  const [samples, setSamples] = useState(FALLBACK_SAMPLES);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [apiConnected, setApiConnected] = useState(true);
  const [demoMode, setDemoMode] = useState(false);

  const [loading, setLoading] = useState(false);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [error, setError] = useState('');
  const [syncToast, setSyncToast] = useState('');
  const [analysis, setAnalysis] = useState(null);

  const [activeTab, setActiveTab] = useState('findings');
  const [activeQuote, setActiveQuote] = useState('');
  const [approved, setApproved] = useState(false);
  const [reviewerName, setReviewerName] = useState('');
  const [mobileSourceOpen, setMobileSourceOpen] = useState(false);
  const [clarificationRequest, setClarificationRequest] = useState(() => {
    try { const value = new URLSearchParams(location.search).get('clarify'); return value ? decodePayload(value) : null; } catch { return null; }
  });
  const [shareLink, setShareLink] = useState('');

  useEffect(() => {
    fetch(apiUrl('/api/health'), { cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw new Error('Health check failed');
        return r.json();
      })
      .then((data) => {
        setApiConnected(true);
        setGeminiConfigured(Boolean(data.geminiConfigured));
      })
      .catch(() => {
        setApiConnected(false);
      });

    fetch(apiUrl('/api/samples'))
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.samples) && data.samples.length > 0) {
          setSamples(data.samples);
        }
      })
      .catch(() => {});
  }, []);

  const showSyncToast = (msg) => {
    setSyncToast(msg);
    setTimeout(() => setSyncToast(''), 2600);
  };

  /**
   * Recomputes completenessScore and syncs Confirmed/Open items into the Brief
   * whenever findings are edited, reclassified, added, or removed.
   */
  const syncAnalysisFromFindings = (prev, nextFindings) => {
    const confirmed = nextFindings.filter((f) => f.classification === 'confirmed');
    const open = nextFindings.filter((f) => f.classification !== 'confirmed');

    // Recompute completenessBreakdown dynamically from findings
    const existingBreakdown = prev.metrics?.completenessBreakdown || [];
    const nextBreakdown = existingBreakdown.map((item) => {
      const catLower = item.category.toLowerCase();
      const matching = nextFindings.filter(
        (f) =>
          (f.category || '').toLowerCase() === catLower ||
          (catLower.includes('page') && (f.rawCategory === 'pages_screens' || f.title.toLowerCase().includes('page'))) ||
          (catLower.includes('timeline') && (f.rawCategory === 'deadline' || f.title.toLowerCase().includes('deadline'))) ||
          (catLower.includes('audience') && (f.rawCategory === 'audience' || f.title.toLowerCase().includes('user'))) ||
          (catLower.includes('content') && (f.rawCategory === 'content' || f.title.toLowerCase().includes('content'))) ||
          (catLower.includes('acceptance') && (f.rawCategory === 'definition_of_done' || f.title.toLowerCase().includes('acceptance')))
      );

      let status = 'missing';
      if (matching.some((m) => m.classification === 'confirmed')) {
        status = 'covered';
      } else if (matching.some((m) => m.classification === 'unclear')) {
        status = 'partial';
      }
      return { ...item, status };
    });

    let score;
    if (nextBreakdown.length > 0) {
      const covered = nextBreakdown.filter((c) => c.status === 'covered').length;
      const partial = nextBreakdown.filter((c) => c.status === 'partial').length;
      score = Math.round(((covered + partial * 0.4) / nextBreakdown.length) * 100);
    } else {
      const total = nextFindings.length || 1;
      score = Math.max(10, Math.min(100, Math.round((confirmed.length / total) * 100)));
    }

    const confirmedDeliverables =
      confirmed.length > 0
        ? confirmed.map((f) =>
            f.explanation && f.explanation !== 'Explicitly stated in the client request.'
              ? `${f.title} — ${f.explanation}`
              : f.title
          )
        : ['To be confirmed'];

    const openDecisions =
      open.length > 0
        ? open.map((f) => `${f.title} (${f.classification}) — To be confirmed`)
        : ['None — all identified items confirmed'];

    // Auto-sync checklist from findings while preserving custom user-added items
    const customItems = (prev.brief?.checklist || []).filter((item) =>
      String(item.id || '').startsWith('chk-custom-')
    );

    const syncedChecklist = [
      ...confirmed.map((f) => ({
        id: `chk-${f.id}`,
        text:
          f.explanation && f.explanation !== 'Explicitly stated in the client request.'
            ? `${f.title}: ${f.explanation}`
            : f.title,
        done: true,
        confirmed: true,
      })),
      ...open.map((f) => ({
        id: `chk-${f.id}`,
        text: `Confirm ${f.title.toLowerCase()}`,
        done: false,
        confirmed: false,
      })),
      ...customItems,
    ];

    return {
      ...prev,
      findings: nextFindings,
      metrics: {
        ...prev.metrics,
        completenessScore: score,
        completenessBreakdown: nextBreakdown,
      },
      brief: {
        ...prev.brief,
        confirmedDeliverables,
        openDecisions,
        checklist: syncedChecklist,
      },
    };
  };

  const handleAnalyze = async (overrideText) => {
    const textToAnalyze = typeof overrideText === 'string' ? overrideText : requestText;
    const isReanalyze = typeof overrideText === 'string';
    if (isReanalyze) {
      setReanalyzing(true);
    } else {
      setLoading(true);
    }
    setError('');
    try {
      const res = await fetch(apiUrl('/api/analyze'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestText: textToAnalyze, demoMode }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Analysis failed.');
      }
      if (data.isProjectRequest === false) {
        throw new Error(
          data.notes ||
            'This does not appear to be a project request. Please describe what you want to build.'
        );
      }
      setRequestText(textToAnalyze.trim());
      setOriginalText(textToAnalyze.trim());
      setAnalysis(data);
      setActiveTab('findings');
      setActiveQuote('');
      setApproved(false);
      if (isReanalyze) {
        showSyncToast('Request updated & brief regenerated');
      }
    } catch (err) {
      setError(err.message || 'Unable to reach BriefReady API.');
    } finally {
      setLoading(false);
      setReanalyzing(false);
    }
  };

  const handleReset = () => {
    setAnalysis(null);
    setOriginalText('');
    setActiveQuote('');
    setApproved(false);
    setError('');
  };

  // Human-review mutation helpers (automatically classified & synced to Brief)
  const applyDetailToBriefField = (brief, titleOrCategory, detail, isConfirmed) => {
    if (!isConfirmed) return brief;
    const text = String(titleOrCategory || '').toLowerCase();
    const next = { ...brief };
    if (text.includes('timeline') || text.includes('deadline') || text.includes('date')) {
      next.timeline = detail;
    } else if (text.includes('user') || text.includes('audience') || text.includes('persona')) {
      next.targetUsers = detail;
    } else if (text.includes('content') || text.includes('responsib') || text.includes('owner')) {
      next.responsibilities = detail;
    } else if (text.includes('accept') || text.includes('sign-off') || text.includes('criteria')) {
      next.acceptanceCriteria = detail;
    }
    return next;
  };

  const clarifyFinding = async (id, { title, detail }) => {
    setApproved(false);
    setError('');
    const target = analysis.findings.find((f) => f.id === id);

    const res = await fetch(apiUrl('/api/verify-clarification'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        findingTitle: title || target?.title || 'Requirement',
        category: target?.category || 'Scope',
        userInput: detail,
        demoMode,
      }),
    });
    const verdict = await res.json();
    if (!res.ok) {
      throw new Error(verdict.error || 'Verification failed.');
    }

    setAnalysis((prev) => {
      const nextFindings = prev.findings.map((f) => {
        if (f.id !== id) return f;
        return {
          ...f,
          title,
          classification: verdict.status,
          explanation:
            verdict.status === 'confirmed'
              ? verdict.statement || detail.trim()
              : `${detail.trim() ? `"${detail.trim()}" — ` : ''}${verdict.reason}`,
          verificationNote: verdict.status !== 'confirmed' ? verdict.reason : '',
        };
      });

      const synced = syncAnalysisFromFindings(prev, nextFindings);
      const targetFinding = nextFindings.find((f) => f.id === id);
      synced.brief = applyDetailToBriefField(
        synced.brief,
        `${targetFinding?.title || ''} ${targetFinding?.category || ''}`,
        verdict.statement || detail.trim(),
        verdict.status === 'confirmed'
      );
      return synced;
    });

    if (verdict.status === 'confirmed') {
      showSyncToast('AI verified & promoted to Confirmed — Brief updated');
    } else if (verdict.status === 'unclear') {
      showSyncToast(`Marked Unclear: ${verdict.reason}`);
    } else {
      showSyncToast(`Remains Missing: ${verdict.reason}`);
    }

    return verdict;
  };

  const deleteFinding = (id) => {
    setApproved(false);
    setAnalysis((prev) => {
      const nextFindings = prev.findings.filter((f) => f.id !== id);
      return syncAnalysisFromFindings(prev, nextFindings);
    });
    showSyncToast('Finding removed & Brief updated');
  };

  const addFinding = async ({ title, detail, category }) => {
    setApproved(false);
    setError('');
    const res = await fetch(apiUrl('/api/verify-clarification'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        findingTitle: title.trim(),
        category: category?.trim() || 'Scope',
        userInput: detail,
        demoMode,
      }),
    });
    const verdict = await res.json();
    if (!res.ok) {
      throw new Error(verdict.error || 'Verification failed.');
    }

    setAnalysis((prev) => {
      const nextFindings = [
        ...prev.findings,
        {
          id: `finding-${Date.now()}`,
          title: title.trim(),
          category: category?.trim() || 'Scope',
          classification: verdict.status,
          quote: '',
          quoteVerified: false,
          verificationNote: verdict.status !== 'confirmed' ? verdict.reason : '',
          explanation:
            verdict.status === 'confirmed'
              ? verdict.statement || detail.trim()
              : `${detail?.trim() ? `"${detail.trim()}" — ` : ''}${verdict.reason}`,
        },
      ];
      return syncAnalysisFromFindings(prev, nextFindings);
    });
    showSyncToast(`Added & verified as ${verdict.status}`);
  };

  const toggleContradictionResolved = (id) => {
    setAnalysis((prev) => ({
      ...prev,
      contradictions: prev.contradictions.map((c) =>
        c.id === id ? { ...c, resolved: !c.resolved } : c
      ),
    }));
  };

  const updateQuestion = (id, patch) => {
    setApproved(false);
    setAnalysis((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)),
    }));
  };

  const deleteQuestion = (id) => {
    setApproved(false);
    setAnalysis((prev) => ({
      ...prev,
      questions: prev.questions.filter((q) => q.id !== id),
    }));
  };

  const addQuestion = (newQ) => {
    setApproved(false);
    setAnalysis((prev) => ({
      ...prev,
      questions: [...prev.questions, { ...newQ, id: `q-${Date.now()}` }],
    }));
  };

  const createClarificationLink = () => {
    const questions = analysis.findings.filter((f) => f.classification === 'unclear' || f.classification === 'missing').map((f) => ({
      id: f.id, title: f.title, category: f.category,
      question: analysis.questions.find((q) => q.impactArea === f.category)?.question || f.explanation,
    }));
    const payload = encodePayload({ projectTitle: analysis.brief.title, questions });
    const link = `${location.origin}${location.pathname}?clarify=${payload}`;
    setShareLink(link);
    navigator.clipboard?.writeText(link);
  };

  const importClarifications = async (payload) => {
    const answers = payload?.answers || [];
    for (const answer of answers) {
      if (!answer.answer?.trim()) continue;
      const target = analysis.findings.find((f) => f.id === answer.id);
      if (target) await clarifyFinding(target.id, { title: target.title, detail: answer.answer });
    }
    showSyncToast(`Imported ${answers.filter((a) => a.answer?.trim()).length} client answer(s)`);
  };

  const updateBrief = (updatedBrief) => {
    setApproved(false);
    setAnalysis((prev) => ({
      ...prev,
      brief: updatedBrief,
    }));
  };

  return (
    <div className="min-h-screen bg-[#F3F6FA] text-[#19243A]">
      {clarificationRequest ? <ClarificationPage request={clarificationRequest} /> : <>
      <Header
        hasAnalysis={Boolean(analysis)}
        analysisMode={analysis?.analysisMode}
        onReset={handleReset}
      />

      {!analysis ? (
        <IntakeView
          requestText={requestText}
          setRequestText={setRequestText}
          samples={samples}
          onAnalyze={handleAnalyze}
          loading={loading}
          error={error}
          geminiConfigured={geminiConfigured}
          apiConnected={apiConnected}
          demoMode={demoMode}
          setDemoMode={setDemoMode}
        />
      ) : (
        <main className="mx-auto max-w-[1440px] px-3 py-4 sm:px-6 sm:py-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE3ED] bg-white px-4 py-3 sm:px-5">
            <div>
              <h1 className="text-base font-semibold text-[#1C2B44]">Review this request</h1>
              <p className="mt-0.5 text-xs text-[#718096]">{analysis.findings.length} details found · {analysis.findings.filter((f) => f.classification !== 'confirmed').length} need your input</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {syncToast && <span role="status" className="text-xs text-[#277A64]">{syncToast}</span>}
              <button type="button" onClick={createClarificationLink} className="rounded-lg border border-[#DCE3ED] bg-white px-3 py-2 text-xs font-semibold text-[#34445E] hover:border-[#7893C4]">Send questions to client</button>
            </div>
          </div>
          {shareLink && <p role="status" className="mb-3 text-xs text-[#277A64]">A link to the client questions was copied. You can paste it into a message.</p>}

          {error && (
            <div
              role="alert"
              className="mb-4 rounded border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#991B1B]"
            >
              {error}
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
            {/* Mobile/Tablet Collapsible Toggle for Source & Metrics */}
            <div className="lg:hidden">
              <button
                type="button"
                onClick={() => setMobileSourceOpen((v) => !v)}
                className="flex w-full items-center justify-between rounded-md border border-[#E5E5E0] bg-white px-4 py-2.5 text-left text-xs font-medium text-[#141413]"
              >
                <span className="flex items-center gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#8C8C85]">
                    Original request
                  </span>
                  <span className="rounded border border-[#E5E5E0] bg-[#FAFAF8] px-1.5 py-0.5 font-mono text-[10px] text-[#141413]">
                    {analysis.metrics.completenessScore}% of details clear
                  </span>
                </span>
                <span className="font-mono text-[11px] text-[#5C5C57]">
                  {mobileSourceOpen ? 'Hide ▲' : 'Show ▼'}
                </span>
              </button>
            </div>

            {/* Left Split Pane: Preserved Original Request & Indicators */}
            <div className={`${mobileSourceOpen ? 'block' : 'hidden'} lg:col-span-5 lg:block xl:col-span-4`}>
              <SourcePane
                originalText={originalText}
                analysis={analysis}
                activeQuote={activeQuote}
                onSelectQuote={(q) => {
                  setActiveQuote(q);
                  if (q) setMobileSourceOpen(true);
                }}
                onReanalyzeRequest={handleAnalyze}
                reanalyzing={reanalyzing}
              />
            </div>

            {/* Right Split Pane: Structured Review Workbench */}
            <div className="min-w-0 lg:col-span-7 xl:col-span-8">
              {/* Minimal Tab Bar */}
              <div className="mb-5 flex flex-nowrap gap-1 overflow-x-auto border-b border-[#E5E5E0]">
                {TABS.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 text-xs font-medium transition-colors sm:px-3.5 ${
                        isActive
                          ? 'border-[#141413] text-[#141413]'
                          : 'border-transparent text-[#8C8C85] hover:text-[#141413]'
                      }`}
                    >
                      {tab.label}
                      {tab.id === 'export' && approved && (
                        <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[#166534]" />
                      )}
                    </button>
                  );
                })}
              </div>

              {activeTab === 'findings' && (
                <FindingsTab
                  findings={analysis.findings}
                  contradictions={analysis.contradictions}
                  onClarifyFinding={clarifyFinding}
                  onDeleteFinding={deleteFinding}
                  onAddFinding={addFinding}
                  onToggleContradictionResolved={toggleContradictionResolved}
                  activeQuote={activeQuote}
                  onSelectQuote={setActiveQuote}
                />
              )}

              {activeTab === 'questions' && (
                <QuestionsRisksTab
                  questions={analysis.questions}
                  risks={analysis.risks}
                  onUpdateQuestion={updateQuestion}
                  onDeleteQuestion={deleteQuestion}
                  onAddQuestion={addQuestion}
                />
              )}

              {activeTab === 'brief' && (
                <BriefChecklistTab brief={analysis.brief} onUpdateBrief={updateBrief} />
              )}

              {activeTab === 'export' && (
                <ReviewExportTab
                  analysis={analysis}
                  originalText={originalText}
                  approved={approved}
                  setApproved={setApproved}
                  reviewerName={reviewerName}
                  setReviewerName={setReviewerName}
                  onImportClarifications={importClarifications}
                />
              )}
            </div>
          </div>
        </main>
      )}
      </>}
    </div>
  );
}
