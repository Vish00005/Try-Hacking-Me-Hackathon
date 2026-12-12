import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  HelpCircle,
  MinusCircle,
  Plus,
  Trash2,
} from 'lucide-react';

const BADGE_STYLES = {
  confirmed: {
    label: 'Confirmed',
    cls: 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]',
    Icon: CheckCircle2,
  },
  unclear: {
    label: 'Unclear',
    cls: 'border-[#FED7AA] bg-[#FFF7ED] text-[#9A3412]',
    Icon: HelpCircle,
  },
  missing: {
    label: 'Missing',
    cls: 'border-[#D1D5DB] bg-[#F3F4F6] text-[#374151]',
    Icon: MinusCircle,
  },
};

const FIELD_GUIDANCE = {
  pages_screens: {
    placeholder: 'e.g. "5 pages: Home, Shop, Product Details, Cart, Contact"',
    hint: 'State the exact number and names of pages or screens.',
    examples: ['5 pages: Home, Shop, Product, Cart, Contact'],
  },
  deadline: {
    placeholder: 'e.g. "15 days" or "Launch by May 20, 2026"',
    hint: 'Pick a target date or enter a specific number of days/weeks.',
    isDate: true,
    examples: ['15 days from kickoff', '30 days'],
  },
  audience: {
    placeholder: 'e.g. "Retail shoppers (browse & buy) and 2 admin staff (manage orders)"',
    hint: 'Specify who will use the product and their roles.',
    examples: ['Retail customers and 2 store admins'],
  },
  features: {
    placeholder: 'e.g. "User login, product search with filters, order tracking"',
    hint: 'List the concrete actions users must be able to perform.',
    examples: ['User signup/login, search filters, order history'],
  },
  content: {
    placeholder: 'e.g. "Client provides all product photos, copy, and logo before kickoff"',
    hint: 'Clarify who supplies text, images, and domain data.',
    examples: ['Client supplies all copy, images, and logo'],
  },
  design_style: {
    placeholder: 'e.g. "Minimalist layout like stripe.com using navy and white brand colors"',
    hint: 'Share reference sites, brand guidelines, or measurable style choices.',
    examples: ['Minimalist layout like stripe.com with navy/white palette'],
  },
  platform_tech: {
    placeholder: 'e.g. "Responsive web app hosted on Vercel; page load under 2 seconds"',
    hint: 'Specify target platforms, hosting, or measurable performance targets.',
    examples: ['Responsive web app hosted on Vercel'],
  },
  budget_payment: {
    placeholder: 'e.g. "Fixed budget $2,500; 50% upfront, 50% on final sign-off"',
    hint: 'State budget range or milestone payment terms.',
    examples: ['50% upfront, 50% on final sign-off'],
  },
  definition_of_done: {
    placeholder: 'e.g. "Approved after all pages pass mobile/desktop QA and test checkout"',
    hint: 'Define how completion and sign-off will be tested.',
    examples: ['Signed off after mobile/desktop QA and test checkout'],
  },
  ecommerce_payment: {
    placeholder: 'e.g. "Stripe (cards) and Razorpay (UPI/netbanking)"',
    hint: 'Name the exact payment gateways or methods required.',
    examples: ['Stripe (cards) and Razorpay (UPI)'],
  },
  ecommerce_shipping: {
    placeholder: 'e.g. "India-wide shipping; flat ₹99 under ₹999, free above ₹999"',
    hint: 'Specify shipping regions and rate rules.',
    examples: ['Domestic shipping; flat rate under $50, free above $50'],
  },
  ecommerce_catalogue: {
    placeholder: 'e.g. "40 products at launch with Size (S/M/L) and Color variants"',
    hint: 'State initial product count and whether variants/inventory are needed.',
    examples: ['~40 products with Size and Color variants'],
  },
  responsibilities: {
    placeholder: 'e.g. "Developer handles build & deploy; client provides domain & copy"',
    hint: 'Clarify who owns build, content, and deployment.',
    examples: ['Developer handles build/deploy; client provides domain & copy'],
  },
};

function getGuidanceForFinding(finding) {
  if (finding?.rawCategory && FIELD_GUIDANCE[finding.rawCategory]) {
    return FIELD_GUIDANCE[finding.rawCategory];
  }
  const hay = `${finding?.title || ''} ${finding?.category || ''}`.toLowerCase();
  if (hay.includes('page') || hay.includes('screen')) return FIELD_GUIDANCE.pages_screens;
  if (hay.includes('deadline') || hay.includes('timeline') || hay.includes('date')) {
    return FIELD_GUIDANCE.deadline;
  }
  if (hay.includes('user') || hay.includes('audience')) return FIELD_GUIDANCE.audience;
  if (hay.includes('content') || hay.includes('asset')) return FIELD_GUIDANCE.content;
  if (hay.includes('budget') || hay.includes('payment')) return FIELD_GUIDANCE.budget_payment;
  if (hay.includes('accept') || hay.includes('sign-off')) return FIELD_GUIDANCE.definition_of_done;
  if (hay.includes('platform') || hay.includes('hosting') || hay.includes('tech')) {
    return FIELD_GUIDANCE.platform_tech;
  }
  return {
    placeholder: 'Enter a specific, measurable decision (avoid vague words like "soon" or "modern")...',
    hint: 'Provide concrete numbers, dates, names, or rules.',
    examples: [],
  };
}

export function FindingsTab({
  findings,
  contradictions,
  onClarifyFinding,
  onDeleteFinding,
  onAddFinding,
  onToggleContradictionResolved,
  activeQuote,
  onSelectQuote,
}) {
  const [filter, setFilter] = useState('all');
  const [editingId, setEditingId] = useState(null);
  const [verifyingId, setVerifyingId] = useState(null);
  const [addingSubmitting, setAddingSubmitting] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [clarifyInput, setClarifyInput] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newFinding, setNewFinding] = useState({
    title: '',
    detail: '',
    category: 'Scope',
  });

  const counts = {
    all: findings.length,
    confirmed: findings.filter((f) => f.classification === 'confirmed').length,
    unclear: findings.filter((f) => f.classification === 'unclear').length,
    missing: findings.filter((f) => f.classification === 'missing').length,
  };

  const visibleFindings =
    filter === 'all' ? findings : findings.filter((f) => f.classification === filter);

  const startClarify = (f) => {
    setVerifyError('');
    setEditingId(f.id);
    setEditTitle(f.title);
    setClarifyInput(f.classification === 'confirmed' ? f.explanation : '');
  };

  const saveClarification = async (f) => {
    setVerifyingId(f.id);
    setVerifyError('');
    try {
      await onClarifyFinding(f.id, {
        title: editTitle.trim() || f.title,
        detail: clarifyInput,
      });
      setEditingId(null);
    } catch (err) {
      setVerifyError(err.message || 'Verification failed.');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    if (!newFinding.title.trim()) return;
    setAddingSubmitting(true);
    setVerifyError('');
    try {
      await onAddFinding(newFinding);
      setNewFinding({ title: '', detail: '', category: 'Scope' });
      setShowAddForm(false);
    } catch (err) {
      setVerifyError(err.message || 'Verification failed.');
    } finally {
      setAddingSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Contradictions Banner */}
      {contradictions?.length > 0 && (
        <section className="rounded-md border border-[#FECACA] bg-[#FEF2F2]/70 p-4">
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[#991B1B]" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#991B1B]">
              Potential Contradictions Detected ({contradictions.length})
            </h3>
          </div>
          <div className="space-y-3">
            {contradictions.map((c) => (
              <div
                key={c.id}
                className="rounded border border-[#FECACA] bg-white p-3.5 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
                    <button
                      type="button"
                      onClick={() => onSelectQuote(c.phraseA)}
                      className="rounded bg-[#FEF2F2] px-1.5 py-0.5 text-[#991B1B] hover:underline"
                    >
                      "{c.phraseA}"
                    </button>
                    <span className="text-[#8C8C85]">vs</span>
                    <button
                      type="button"
                      onClick={() => onSelectQuote(c.phraseB)}
                      className="rounded bg-[#FEF2F2] px-1.5 py-0.5 text-[#991B1B] hover:underline"
                    >
                      "{c.phraseB}"
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleContradictionResolved(c.id)}
                    className={`rounded border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                      c.resolved
                        ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                        : 'border-[#D6D6D0] bg-white text-[#5C5C57] hover:border-[#141413]'
                    }`}
                  >
                    {c.resolved ? 'Resolved' : 'Mark Resolved'}
                  </button>
                </div>
                <p className="mt-2 text-xs text-[#141413]">{c.description}</p>
                <p className="mt-1 text-xs text-[#5C5C57]">
                  <span className="font-medium">Action:</span> {c.resolutionPrompt}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filter & Add Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {['all', 'confirmed', 'unclear', 'missing'].map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded border px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                filter === key
                  ? 'border-[#141413] bg-[#141413] text-white'
                  : 'border-[#E5E5E0] bg-white text-[#5C5C57] hover:border-[#141413] hover:text-[#141413]'
              }`}
            >
              {key} ({counts[key]})
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-1 rounded border border-[#E5E5E0] bg-white px-2.5 py-1 text-xs font-medium text-[#141413] hover:border-[#141413]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Requirement
        </button>
      </div>

      {/* Add Finding Form (status is auto-classified!) */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="space-y-3 rounded-md border border-[#141413] bg-white p-4"
        >
          <p className="text-[11px] text-[#5C5C57]">
            Enter a requirement and concrete detail—status is automatically verified as Confirmed,
            Unclear, or Missing.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder="Requirement title (e.g. Target deadline)"
              value={newFinding.title}
              onChange={(e) => setNewFinding({ ...newFinding, title: e.target.value })}
              className="rounded border border-[#D6D6D0] px-3 py-1.5 text-xs focus:border-[#141413] focus:outline-none"
            />
            <input
              type="text"
              placeholder="Category (e.g. Timeline, Scope)"
              value={newFinding.category}
              onChange={(e) => setNewFinding({ ...newFinding, category: e.target.value })}
              className="rounded border border-[#D6D6D0] px-3 py-1.5 text-xs focus:border-[#141413] focus:outline-none"
            />
          </div>
          <textarea
            rows={2}
            placeholder="Concrete detail (e.g. 14 days, 5 pages, Stripe checkout)..."
            value={newFinding.detail}
            onChange={(e) => setNewFinding({ ...newFinding, detail: e.target.value })}
            className="w-full rounded border border-[#D6D6D0] px-3 py-1.5 text-xs focus:border-[#141413] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded border border-[#D6D6D0] px-3 py-1 text-xs text-[#5C5C57]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded bg-[#141413] px-3 py-1 text-xs font-medium text-white"
            >
              Verify & Add
            </button>
          </div>
        </form>
      )}

      {/* Findings List */}
      <div className="space-y-3">
        {visibleFindings.map((f) => {
          const badge = BADGE_STYLES[f.classification] || BADGE_STYLES.unclear;
          const BadgeIcon = badge.Icon;
          const isEditing = editingId === f.id;
          const isHighlighted = activeQuote && f.quote && activeQuote === f.quote;

          return (
            <article
              key={f.id}
              onClick={() => f.quote && onSelectQuote(f.quote)}
              className={`rounded-md border bg-white p-4 transition-colors ${
                isHighlighted
                  ? 'border-[#141413] ring-1 ring-[#141413]'
                  : 'border-[#E5E5E0] hover:border-[#C5C5BE]'
              } ${f.quote ? 'cursor-pointer' : ''}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${badge.cls}`}
                    title="Classification is automatically determined from the provided detail"
                  >
                    <BadgeIcon className="h-3 w-3" />
                    {badge.label}
                  </span>
                  <span className="font-mono text-[11px] text-[#8C8C85]">{f.category}</span>
                </div>

                {/* Human Action Controls (no manual status dropdown) */}
                <div
                  className="flex items-center gap-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => startClarify(f)}
                      className={`inline-flex items-center gap-1 rounded border px-2.5 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                        f.classification === 'confirmed'
                          ? 'border-[#E5E5E0] bg-[#FAFAF8] text-[#5C5C57] hover:border-[#141413] hover:text-[#141413]'
                          : 'border-[#141413] bg-[#141413] text-white hover:opacity-90'
                      }`}
                    >
                      <Edit3 className="h-3 w-3" />
                      {f.classification === 'confirmed' ? 'Edit' : 'Provide Detail'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onDeleteFinding(f.id)}
                    title="Remove finding"
                    className="rounded p-1 text-[#8C8C85] hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {isEditing ? (() => {
                const guidance = getGuidanceForFinding(f);
                return (
                  <div
                    className="mt-3 space-y-2.5 rounded border border-[#E5E5E0] bg-[#FAFAF8] p-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="Requirement title"
                      className="w-full rounded border border-[#D6D6D0] bg-white px-2.5 py-1.5 text-sm font-medium focus:border-[#141413] focus:outline-none"
                    />
                    <div>
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                        <label className="font-mono text-[10px] uppercase tracking-wider text-[#5C5C57]">
                          {guidance.hint}
                        </label>
                        {guidance.isDate && (
                          <input
                            type="date"
                            aria-label="Pick target date"
                            onChange={(e) => {
                              if (e.target.value) {
                                setClarifyInput(`Target launch date: ${e.target.value}`);
                              }
                            }}
                            className="rounded border border-[#D6D6D0] bg-white px-2 py-0.5 font-mono text-[11px] text-[#141413] focus:border-[#141413] focus:outline-none"
                          />
                        )}
                      </div>
                      <textarea
                        rows={2}
                        autoFocus
                        value={clarifyInput}
                        placeholder={guidance.placeholder}
                        onChange={(e) => setClarifyInput(e.target.value)}
                        className="w-full rounded border border-[#D6D6D0] bg-white px-2.5 py-1.5 text-xs focus:border-[#141413] focus:outline-none"
                      />
                      {guidance.examples?.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] text-[#8C8C85]">Example:</span>
                          {guidance.examples.map((ex, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => setClarifyInput(ex)}
                              className="rounded border border-[#E5E5E0] bg-white px-2 py-0.5 font-mono text-[10px] text-[#5C5C57] hover:border-[#141413] hover:text-[#141413]"
                            >
                              {ex}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={verifyingId === f.id}
                        onClick={() => setEditingId(null)}
                        className="rounded border border-[#D6D6D0] bg-white px-2.5 py-1 text-xs text-[#5C5C57] disabled:opacity-40"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={verifyingId === f.id}
                        onClick={() => saveClarification(f)}
                        className="inline-flex items-center gap-1.5 rounded bg-[#141413] px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
                      >
                        {verifyingId === f.id ? 'Verifying with AI...' : 'Verify & Save'}
                      </button>
                    </div>
                    {verifyError && (
                      <p className="text-[11px] text-[#991B1B]">{verifyError}</p>
                    )}
                  </div>
                );
              })() : (
                <>
                  <h4 className="mt-2.5 text-sm font-medium text-[#141413]">{f.title}</h4>

                  {f.quote && (
                    <div className="mt-2 flex items-start justify-between gap-2 rounded border border-[#E5E5E0] bg-[#FAFAF8] px-3 py-2">
                      <p className="font-mono text-xs leading-relaxed text-[#141413]">
                        "{f.quote}"
                      </p>
                      <span
                        className={`shrink-0 font-mono text-[10px] ${
                          f.quoteVerified ? 'text-[#166534]' : 'text-[#9A3412]'
                        }`}
                      >
                        {f.quoteVerified ? 'Verified' : 'Unverified'}
                      </span>
                    </div>
                  )}

                  {f.verificationNote && (
                    <p className="mt-1.5 text-[11px] text-[#9A3412]">{f.verificationNote}</p>
                  )}

                  <p className="mt-2 text-xs leading-relaxed text-[#5C5C57]">{f.explanation}</p>
                </>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
