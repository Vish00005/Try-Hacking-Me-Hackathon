import { verifyQuoteInSource } from './evidenceValidator.js';

const CATEGORY_LABELS = {
  project_type: 'Project Type',
  audience: 'Target Audience',
  pages_screens: 'Pages & Screens',
  features: 'Core Features',
  content: 'Content & Assets',
  design_style: 'Design & Style',
  platform_tech: 'Platform & Tech',
  deadline: 'Timeline & Deadline',
  budget_payment: 'Budget & Payment',
  responsibilities: 'Responsibilities',
  definition_of_done: 'Acceptance Criteria',
  revisions_support: 'Revisions & Support',
  ecommerce_payment: 'E-Commerce Payment',
  ecommerce_shipping: 'E-Commerce Shipping',
  ecommerce_catalogue: 'E-Commerce Catalogue',
  other: 'Other',
};

const CORE_MISSING_CHECKS = [
  {
    category: 'pages_screens',
    title: 'Pages / screens list',
    priority: 'high',
    explanation: 'No specific pages, screens, or navigation structure is stated.',
    question: 'Which specific pages or screens do you need in the first version?',
  },
  {
    category: 'deadline',
    title: 'Target deadline',
    priority: 'high',
    explanation: 'No calendar deadline or delivery timeframe is specified.',
    question: 'What is your target launch date or timeframe?',
  },
  {
    category: 'audience',
    title: 'Target users & roles',
    priority: 'medium',
    explanation: 'Target user roles or permissions are not clearly defined.',
    question: 'Who are the main user types, and what should each role be able to do?',
  },
  {
    category: 'content',
    title: 'Content & asset ownership',
    priority: 'medium',
    explanation: 'It is not stated who will supply text, images, or domain data.',
    question: 'Who will provide the written copy, images, and product/domain content?',
  },
  {
    category: 'budget_payment',
    title: 'Budget range & payment terms',
    priority: 'medium',
    explanation: 'No budget constraint or payment schedule is mentioned.',
    question: 'Do you have a target budget range or preferred milestone payment structure?',
  },
  {
    category: 'definition_of_done',
    title: 'Acceptance criteria',
    priority: 'medium',
    explanation: 'No criteria are stated for how completion and sign-off will be evaluated.',
    question: 'How will you test and sign off that the project is complete?',
  },
  {
    category: 'platform_tech',
    title: 'Hosting & technical constraints',
    priority: 'low',
    explanation: 'No hosting, domain, or required third-party integrations are specified.',
    question: 'Do you have existing hosting, domain, or technical stack preferences?',
  },
];

const ECOMMERCE_MISSING_CHECKS = [
  {
    category: 'ecommerce_payment',
    title: 'Online payment methods',
    priority: 'high',
    explanation: 'No payment gateway or accepted payment methods are stated.',
    question: 'Which payment methods or gateways (e.g., cards, UPI, Stripe, Razorpay) are required?',
  },
  {
    category: 'ecommerce_shipping',
    title: 'Shipping & delivery rules',
    priority: 'medium',
    explanation: 'Shipping regions, rates, or fulfillment expectations are not stated.',
    question: 'Where will you ship products, and how should shipping rates be calculated?',
  },
  {
    category: 'ecommerce_catalogue',
    title: 'Product catalogue size & details',
    priority: 'medium',
    explanation: 'Product count, variants (size/color), and inventory needs are not stated.',
    question: 'Roughly how many products will you launch with, and do they have variants?',
  },
];

const PROJECT_PACKS = {
  saas: [
    { category: 'other', forceMissing: true, title: 'Core workflows & roles', priority: 'high', explanation: 'Core user workflows and permission levels are not defined.', question: 'What are the key workflows and user roles for the first release?' },
    { category: 'other', forceMissing: true, title: 'Authentication & data access', priority: 'high', explanation: 'Sign-in and data access expectations are not stated.', question: 'How should users sign in, and what data can each role access?' },
  ],
  mobile: [
    { category: 'other', forceMissing: true, title: 'Mobile platform & device support', priority: 'high', explanation: 'Target mobile platforms and supported devices are not stated.', question: 'Should the app support iOS, Android, or both, and which device versions?' },
    { category: 'other', forceMissing: true, title: 'App release & store ownership', priority: 'medium', explanation: 'App store release and account ownership are not stated.', question: 'Who owns the Apple/Google developer accounts and store submission?' },
  ],
  marketing: [
    { category: 'other', forceMissing: true, title: 'Conversion goal & calls to action', priority: 'high', explanation: 'The primary visitor action is not defined.', question: 'What is the main action visitors should take on the site?' },
    { category: 'other', forceMissing: true, title: 'Lead capture & analytics', priority: 'medium', explanation: 'Lead capture and measurement needs are not stated.', question: 'Do you need a contact or lead form, and what should be measured?' },
  ],
};

function findSourceLabel(text, quote) {
  if (!quote) return '';
  const index = text.toLowerCase().indexOf(quote.toLowerCase());
  const prefix = text.slice(0, Math.max(0, index));
  const markers = [...prefix.matchAll(/^\s*(?:\[Source:\s*([^\]]+)\]|\[Message\s+\d+\s*[-—:]\s*([^\]]+)\]|From:\s*(.+))\s*$/gim)];
  const last = markers.at(-1);
  return last ? (last[1] || last[2] || last[3] || '').trim() : '';
}

/**
 * Converts the strict extraction output ({ language, is_project_request, items, notes })
 * into the full BriefReady workbench payload, verifying every quote against originalText
 * and computing missing decisions, questions, risks, completeness, and draft brief in code.
 */
export function buildWorkbenchFromExtraction(raw, originalText) {
  const isProjectRequest = raw?.is_project_request !== false;
  const language = typeof raw?.language === 'string' ? raw.language : 'en';
  const rawItems = Array.isArray(raw?.items) ? raw.items : [];

  if (!isProjectRequest) {
    return {
      isProjectRequest: false,
      language,
      notes: raw?.notes || 'The submitted text does not appear to be a project request.',
      projectType: {
        label: 'Not a project request',
        rationale: 'No actionable project request detected in the input.',
        isInterpretation: true,
      },
      metrics: {
        completenessScore: 0,
        aiConfidence: 90,
        completenessBreakdown: [],
        evidenceVerification: { verifiedQuotes: 0, totalQuotedFindings: 0, downgradedCount: 0 },
      },
      findings: [],
      vagueTerms: [],
      contradictions: [],
      questions: [],
      risks: [],
      brief: {
        title: 'No Project Brief Generated',
        overview: 'To be confirmed',
        targetUsers: 'To be confirmed',
        confirmedDeliverables: ['To be confirmed'],
        openDecisions: ['Provide a project request describing what you want to build.'],
        timeline: 'To be confirmed',
        responsibilities: 'To be confirmed',
        acceptanceCriteria: 'To be confirmed',
        checklist: [],
      },
    };
  }

  let verifiedQuotes = 0;
  let totalQuotedFindings = 0;
  let downgradedCount = 0;
  const seenQuotes = new Set();

  const findings = [];
  const vagueTerms = [];
  const questions = [];

  for (let i = 0; i < rawItems.length; i++) {
    const item = rawItems[i];
    if (!item || typeof item !== 'object') continue;

    const category = CATEGORY_LABELS[item.category] ? item.category : 'other';
    const categoryLabel = CATEGORY_LABELS[category];
    let status = item.status === 'confirmed' ? 'confirmed' : 'unclear';
    let quote = typeof item.quote === 'string' ? item.quote.trim() : '';
    const englishQuote =
      typeof item.english_quote === 'string' && item.english_quote.trim()
        ? item.english_quote.trim()
        : null;

    // Rule 3: One quote supports one item
    const normQuoteKey = quote.toLowerCase();
    if (normQuoteKey && seenQuotes.has(normQuoteKey)) {
      continue;
    }
    if (normQuoteKey) {
      seenQuotes.add(normQuoteKey);
    }

    let quoteVerified = false;
    let verificationNote = '';

    if (quote) {
      totalQuotedFindings += 1;
      const check = verifyQuoteInSource(quote, originalText);
      quoteVerified = check.verified;
      if (check.verified) {
        quote = check.matchedQuote;
        verifiedQuotes += 1;
      } else if (status === 'confirmed') {
        status = 'unclear';
        downgradedCount += 1;
        verificationNote =
          'Quoted phrase could not be verified verbatim in the original request; downgraded from Confirmed.';
      } else {
        verificationNote = 'Quoted phrase did not match verbatim; verify manually.';
      }
    } else if (status === 'confirmed') {
      status = 'unclear';
      downgradedCount += 1;
      verificationNote = 'No source quote provided; downgraded from Confirmed.';
    }

    const statement = String(item.statement || '').trim() || 'Extracted requirement';
    const explanation =
      status === 'unclear'
        ? String(item.reason || 'Ambiguous wording requires clarification.').trim()
        : 'Explicitly stated in the client request.';

    findings.push({
      id: item.id || `finding-${i + 1}`,
      title: statement,
      classification: status,
      quote,
      englishQuote,
      quoteVerified,
      verificationNote,
      explanation,
      category: categoryLabel,
      rawCategory: category,
      sourceLabel: findSourceLabel(originalText, quote),
    });

    if (status === 'unclear') {
      vagueTerms.push({
        id: `vague-${vagueTerms.length + 1}`,
        term: quote || statement,
        verifiedInSource: quoteVerified,
        whyUnclear: explanation,
        clarificationNeeded:
          String(item.question || 'Clarify what this means in measurable terms.').trim(),
      });

      if (item.question) {
        questions.push({
          id: `q-unclear-${questions.length + 1}`,
          question: String(item.question).trim(),
          priority: ['deadline', 'pages_screens', 'features', 'budget_payment'].includes(category)
            ? 'high'
            : 'medium',
          impactArea: categoryLabel,
          rationale: explanation,
        });
      }
    }
  }

  // Determine detected project type from extracted items
  const projectTypeItem = findings.find((f) => f.rawCategory === 'project_type');
  const projectTypeLabel = projectTypeItem
    ? projectTypeItem.quote || projectTypeItem.title
    : 'Custom Software Project';

  const isEcommerce =
    /e-?commerce|shop|store|buy online|products|cart|checkout/i.test(originalText) ||
    findings.some((f) => f.rawCategory.startsWith('ecommerce_'));

  // Code handles missing items separately (Rule 7)
  const presentConfirmedCategories = new Set(
    findings.filter((f) => f.classification === 'confirmed').map((f) => f.rawCategory)
  );
  const presentAnyCategories = new Set(findings.map((f) => f.rawCategory));

  const projectPack = /mobile app|ios app|android app/i.test(originalText) ? 'mobile'
    : /saas|web app|software as a service|dashboard|portal/i.test(originalText) ? 'saas'
    : /marketing|business website|landing page|company website/i.test(originalText) ? 'marketing' : null;
  const missingChecks = [
    ...CORE_MISSING_CHECKS,
    ...(isEcommerce ? ECOMMERCE_MISSING_CHECKS : []),
    ...(projectPack ? PROJECT_PACKS[projectPack] : []),
  ];

  const openDecisions = [];
  for (const chk of missingChecks) {
    if (chk.forceMissing || !presentAnyCategories.has(chk.category)) {
      const checkId = chk.forceMissing
        ? String(chk.title).toLowerCase().replace(/[^a-z0-9]+/g, '-')
        : chk.category;
      findings.push({
        id: `missing-${checkId}`,
        title: chk.title,
        classification: 'missing',
        quote: '',
        englishQuote: null,
        quoteVerified: false,
        verificationNote: '',
        explanation: chk.explanation,
        category: CATEGORY_LABELS[chk.category] || 'Scope',
        rawCategory: chk.category,
      });

      questions.push({
        id: `q-missing-${checkId}`,
        question: chk.question,
        priority: chk.priority,
        impactArea: CATEGORY_LABELS[chk.category] || 'Scope',
        rationale: chk.explanation,
      });

      openDecisions.push(`${chk.title} — To be confirmed`);
    }
  }

  // Also add unclear items to openDecisions
  for (const f of findings.filter((x) => x.classification === 'unclear')) {
    openDecisions.push(`${f.title} (Unclear: "${f.quote}") — To be confirmed`);
  }

  // Completeness breakdown & score computed in code
  const breakdownCategories = [
    'project_type',
    'audience',
    'pages_screens',
    'features',
    'deadline',
    'content',
    'definition_of_done',
  ];

  const completenessBreakdown = breakdownCategories.map((cat) => {
    let status = 'missing';
    if (presentConfirmedCategories.has(cat)) status = 'covered';
    else if (presentAnyCategories.has(cat)) status = 'partial';
    return { category: CATEGORY_LABELS[cat], status };
  });

  const coveredCount = completenessBreakdown.filter((c) => c.status === 'covered').length;
  const partialCount = completenessBreakdown.filter((c) => c.status === 'partial').length;
  const completenessScore = Math.round(
    ((coveredCount + partialCount * 0.4) / breakdownCategories.length) * 100
  );

  // Brief fields strictly from confirmed items, otherwise "To be confirmed"
  const confirmedFindings = findings.filter((f) => f.classification === 'confirmed');
  const audienceItem = confirmedFindings.find((f) => f.rawCategory === 'audience');
  const deadlineItem = confirmedFindings.find((f) => f.rawCategory === 'deadline');
  const respItem = confirmedFindings.find((f) => f.rawCategory === 'responsibilities');
  const doneItem = confirmedFindings.find((f) => f.rawCategory === 'definition_of_done');

  const confirmedDeliverables = confirmedFindings.map((f) => f.title);

  const risks = [];
  if (!presentConfirmedCategories.has('pages_screens') || vagueTerms.length > 0) {
    risks.push({
      id: 'risk-scope',
      title: 'Ambiguous scope & revision risk',
      type: 'Scope',
      severity: 'high',
      description:
        'Vague wording or unstated page/screen lists increase the risk of mismatched expectations and mid-project rework.',
    });
  }
  if (!presentConfirmedCategories.has('deadline')) {
    risks.push({
      id: 'risk-timeline',
      title: 'Uncommitted delivery timeline',
      type: 'Timeline',
      severity: 'high',
      description:
        'No confirmed calendar deadline is stated; delivery expectations should be aligned before starting.',
    });
  }
  if (!presentConfirmedCategories.has('definition_of_done')) {
    risks.push({
      id: 'risk-acceptance',
      title: 'Unclear sign-off criteria',
      type: 'Acceptance',
      severity: 'medium',
      description:
        'Without agreed acceptance criteria, final approval and completion sign-off may be disputed.',
    });
  }

  // Flag direct numeric conflicts in categories where two different values cannot both be true.
  const contradictions = [];
  const conflictCategories = new Set(['pages_screens', 'deadline', 'ecommerce_catalogue', 'budget_payment']);
  const numericFindings = findings.filter((f) => f.classification === 'confirmed' && f.quote && conflictCategories.has(f.rawCategory));
  for (let i = 0; i < numericFindings.length; i++) {
    for (let j = i + 1; j < numericFindings.length; j++) {
      const a = numericFindings[i]; const b = numericFindings[j];
      if (a.rawCategory !== b.rawCategory) continue;
      const valuesA = a.quote.match(/\b\d+(?:\.\d+)?\b/g) || [];
      const valuesB = b.quote.match(/\b\d+(?:\.\d+)?\b/g) || [];
      if (!valuesA.length || !valuesB.length || valuesA.some((value) => valuesB.includes(value))) continue;
      contradictions.push({
        id: `contradiction-${contradictions.length + 1}`, phraseA: a.quote, phraseB: b.quote,
        sourceLabelA: a.sourceLabel, sourceLabelB: b.sourceLabel,
        description: `The request gives different numeric values for ${a.category.toLowerCase()}.`,
        resolutionPrompt: 'Which value should the project team use?', resolved: false,
      });
    }
  }

  return {
    isProjectRequest: true,
    language,
    notes: raw?.notes || null,
    projectType: {
      label: projectTypeLabel,
      rationale: projectTypeItem
        ? `Extracted from "${projectTypeItem.quote}". Treated as an interpretation until confirmed.`
        : 'No explicit project type phrase was quoted; treat as an interpretation.',
      isInterpretation: true,
    },
    projectPack: projectPack || (isEcommerce ? 'ecommerce' : 'general'),
    metrics: {
      completenessScore,
      aiConfidence: totalQuotedFindings > 0 ? Math.round((verifiedQuotes / totalQuotedFindings) * 100) : 75,
      completenessBreakdown,
      evidenceVerification: {
        verifiedQuotes,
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
      title: `${projectTypeLabel} — Brief Draft`,
      overview:
        confirmedFindings.length > 0
          ? confirmedFindings.map((f) => f.title).join(' ')
          : 'To be confirmed',
      targetUsers: audienceItem ? audienceItem.title : 'To be confirmed',
      confirmedDeliverables:
        confirmedDeliverables.length > 0 ? confirmedDeliverables : ['To be confirmed'],
      openDecisions: openDecisions.length > 0 ? openDecisions : ['To be confirmed'],
      timeline: deadlineItem ? deadlineItem.title : 'To be confirmed',
      responsibilities: respItem ? respItem.title : 'To be confirmed',
      acceptanceCriteria: doneItem ? doneItem.title : 'To be confirmed',
      checklist: [
        ...confirmedFindings.map((f) => ({
          id: `chk-${f.id}`,
          text: f.title,
          done: true,
          confirmed: true,
        })),
        ...findings
          .filter((f) => f.classification !== 'confirmed')
          .map((f) => ({
            id: `chk-${f.id}`,
            text: `Confirm ${f.title.toLowerCase()}`,
            done: false,
            confirmed: false,
          })),
      ],
    },
  };
}
