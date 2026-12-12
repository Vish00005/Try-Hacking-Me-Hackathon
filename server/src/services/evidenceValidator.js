/**
 * Normalizes whitespace and case for resilient substring matching
 * while preserving original text for exact display.
 */
function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Checks whether a quoted phrase actually appears in the submitted request.
 * Returns { verified: boolean, matchedQuote: string }
 */
export function verifyQuoteInSource(quote, sourceText) {
  if (!quote || typeof quote !== 'string') {
    return { verified: false, matchedQuote: '' };
  }

  const trimmed = quote.trim();
  if (!trimmed) {
    return { verified: false, matchedQuote: '' };
  }

  // 1. Exact match
  if (sourceText.includes(trimmed)) {
    return { verified: true, matchedQuote: trimmed };
  }

  // 2. Case-insensitive / normalized whitespace match
  const normSource = normalizeText(sourceText);
  const normQuote = normalizeText(trimmed);

  if (normQuote.length >= 2 && normSource.includes(normQuote)) {
    // Attempt to find original casing slice
    const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    const regex = new RegExp(escaped, 'i');
    const match = sourceText.match(regex);
    return {
      verified: true,
      matchedQuote: match ? match[0] : trimmed,
    };
  }

  return { verified: false, matchedQuote: trimmed };
}

/**
 * Validates and sanitizes the AI structured output against the original request.
 * Enforces Section 6 Step 4 & Section 10 Evidence Discipline:
 * - Never silently accept a Confirmed finding without verified source evidence.
 * - Ensure all required structures exist and missing brief fields say "To be confirmed".
 */
export function validateAndSanitizeAnalysis(raw, originalText) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('AI returned an invalid non-object response.');
  }

  const ensureString = (val, fallback = 'To be confirmed') =>
    typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;

  const ensureArray = (val) => (Array.isArray(val) ? val : []);

  // Validate findings & verify quotes
  let verifiedQuoteCount = 0;
  let totalQuotedFindings = 0;
  let downgradedCount = 0;

  const findings = ensureArray(raw.findings)
    .filter((f) => f && typeof f === 'object' && f.title)
    .map((f, idx) => {
      let classification = ['confirmed', 'unclear', 'missing'].includes(f.classification)
        ? f.classification
        : 'unclear';

      let quote = typeof f.quote === 'string' ? f.quote.trim() : '';
      let quoteVerified = false;
      let verificationNote = '';

      if (classification === 'confirmed' || classification === 'unclear') {
        if (quote) {
          totalQuotedFindings += 1;
          const check = verifyQuoteInSource(quote, originalText);
          quoteVerified = check.verified;
          if (check.verified) {
            quote = check.matchedQuote;
            verifiedQuoteCount += 1;
          } else if (classification === 'confirmed') {
            // Evidence discipline: never label an inferred detail as Confirmed without source quote
            classification = 'unclear';
            downgradedCount += 1;
            verificationNote =
              'Quoted phrase could not be verified verbatim in the original request; downgraded from Confirmed for human review.';
          } else {
            verificationNote =
              'Quoted phrase did not match the original text verbatim; verify manually.';
          }
        } else if (classification === 'confirmed') {
          classification = 'missing';
          downgradedCount += 1;
          verificationNote =
            'No supporting source quote was provided; reclassified from Confirmed for human review.';
        }
      }

      return {
        id: f.id || `finding-${idx + 1}`,
        title: ensureString(f.title, 'Untitled finding'),
        classification,
        quote,
        quoteVerified,
        verificationNote,
        explanation: ensureString(f.explanation, 'Requires review.'),
        category: ensureString(f.category, 'Scope'),
      };
    });

  // Validate vague language
  const vagueTerms = ensureArray(raw.vagueTerms)
    .filter((v) => v && typeof v === 'object' && v.term)
    .map((v, idx) => {
      const check = verifyQuoteInSource(v.term, originalText);
      return {
        id: `vague-${idx + 1}`,
        term: check.verified ? check.matchedQuote : v.term.trim(),
        verifiedInSource: check.verified,
        whyUnclear: ensureString(v.whyUnclear, 'Subjective or unmeasurable wording.'),
        clarificationNeeded: ensureString(
          v.clarificationNeeded,
          'Define measurable criteria or concrete examples.'
        ),
      };
    });

  // Validate contradictions
  const contradictions = ensureArray(raw.contradictions)
    .filter((c) => c && typeof c === 'object' && (c.phraseA || c.phraseB))
    .map((c, idx) => {
      const checkA = verifyQuoteInSource(c.phraseA, originalText);
      const checkB = verifyQuoteInSource(c.phraseB, originalText);
      return {
        id: `contradiction-${idx + 1}`,
        phraseA: checkA.verified ? checkA.matchedQuote : ensureString(c.phraseA, ''),
        phraseB: checkB.verified ? checkB.matchedQuote : ensureString(c.phraseB, ''),
        bothVerified: checkA.verified && checkB.verified,
        description: ensureString(c.description, 'Potentially conflicting requirements.'),
        resolutionPrompt: ensureString(
          c.resolutionPrompt,
          'Ask the client which statement takes precedence.'
        ),
        resolved: false,
      };
    });

  // Validate prioritised questions
  const questions = ensureArray(raw.questions)
    .filter((q) => q && typeof q === 'object' && q.question)
    .map((q, idx) => ({
      id: `q-${idx + 1}`,
      question: ensureString(q.question, ''),
      priority: ['high', 'medium', 'low'].includes(q.priority) ? q.priority : 'medium',
      impactArea: ensureString(q.impactArea, 'Scope'),
      rationale: ensureString(q.rationale, 'Clarifies an unresolved project decision.'),
    }));

  // Validate risks
  const risks = ensureArray(raw.risks)
    .filter((r) => r && typeof r === 'object' && r.title)
    .map((r, idx) => ({
      id: `risk-${idx + 1}`,
      title: ensureString(r.title, 'Unresolved scope risk'),
      type: ensureString(r.type, 'Scope'),
      severity: ['high', 'medium', 'low'].includes(r.severity) ? r.severity : 'medium',
      description: ensureString(r.description, 'Arises from missing or ambiguous details.'),
    }));

  // Validate brief draft
  const rawBrief = raw.brief && typeof raw.brief === 'object' ? raw.brief : {};
  const checklist = ensureArray(rawBrief.checklist)
    .filter((item) => item && (typeof item === 'string' || item.text))
    .map((item, idx) => {
      if (typeof item === 'string') {
        return { id: `chk-${idx + 1}`, text: item.trim(), done: false, confirmed: false };
      }
      return {
        id: `chk-${idx + 1}`,
        text: ensureString(item.text, 'Confirm requirement'),
        done: Boolean(item.done),
        confirmed: Boolean(item.confirmed),
      };
    });

  const confirmedDeliverables = ensureArray(rawBrief.confirmedDeliverables)
    .map((d) => String(d || '').trim())
    .filter(Boolean);

  const openDecisions = ensureArray(rawBrief.openDecisions)
    .map((d) => String(d || '').trim())
    .filter(Boolean);

  const clampScore = (n, fallback = 50) => {
    const num = Number(n);
    if (Number.isNaN(num)) return fallback;
    return Math.max(0, Math.min(100, Math.round(num)));
  };

  return {
    projectType: {
      label: ensureString(raw.projectType?.label, 'Custom Software Project'),
      rationale: ensureString(
        raw.projectType?.rationale,
        'Inferred from keywords in the request; treat as an AI interpretation.'
      ),
      isInterpretation: true,
    },
    metrics: {
      completenessScore: clampScore(raw.metrics?.completenessScore, 35),
      aiConfidence: clampScore(raw.metrics?.aiConfidence, 70),
      completenessBreakdown: ensureArray(raw.metrics?.completenessBreakdown).map((c) => ({
        category: ensureString(c.category, 'General'),
        status: ['covered', 'partial', 'missing'].includes(c.status) ? c.status : 'missing',
      })),
      evidenceVerification: {
        verifiedQuotes: verifiedQuoteCount,
        totalQuotedFindings,
        downgradedCount,
      },
    },
    findings,
    vagueTerms,
    contradictions,
    questions,
    risks,
    brief: {
      title: ensureString(rawBrief.title, 'Project Brief Draft'),
      overview: ensureString(rawBrief.overview, 'To be confirmed'),
      targetUsers: ensureString(rawBrief.targetUsers, 'To be confirmed'),
      confirmedDeliverables:
        confirmedDeliverables.length > 0 ? confirmedDeliverables : ['To be confirmed'],
      openDecisions: openDecisions.length > 0 ? openDecisions : ['To be confirmed'],
      timeline: ensureString(rawBrief.timeline, 'To be confirmed'),
      responsibilities: ensureString(rawBrief.responsibilities, 'To be confirmed'),
      acceptanceCriteria: ensureString(rawBrief.acceptanceCriteria, 'To be confirmed'),
      checklist,
    },
  };
}
