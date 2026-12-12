import { GoogleGenAI, Type } from '@google/genai';
import {
  SYSTEM_INSTRUCTION,
  CLARIFICATION_VERIFY_INSTRUCTION,
  buildUserPrompt,
} from '../prompts/analysisPrompt.js';
import { buildWorkbenchFromExtraction } from './postProcessor.js';

const EXTRACTION_CATEGORIES = [
  'project_type',
  'audience',
  'pages_screens',
  'features',
  'content',
  'design_style',
  'platform_tech',
  'deadline',
  'budget_payment',
  'responsibilities',
  'definition_of_done',
  'revisions_support',
  'ecommerce_payment',
  'ecommerce_shipping',
  'ecommerce_catalogue',
  'other',
];

const ANALYSIS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    language: { type: Type.STRING },
    is_project_request: { type: Type.BOOLEAN },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          category: { type: Type.STRING, enum: EXTRACTION_CATEGORIES },
          status: { type: Type.STRING, enum: ['confirmed', 'unclear'] },
          statement: { type: Type.STRING },
          quote: { type: Type.STRING },
          reason: { type: Type.STRING, nullable: true },
          question: { type: Type.STRING, nullable: true },
        },
        required: ['id', 'category', 'status', 'statement', 'quote'],
      },
    },
    notes: { type: Type.STRING, nullable: true },
  },
  required: ['language', 'is_project_request', 'items'],
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetryableModelError(err) {
  const status = err?.status || err?.code;
  const msg = String(err?.message || '').toLowerCase();
  return (
    status === 503 ||
    status === 429 ||
    status === 404 ||
    msg.includes('503') ||
    msg.includes('404') ||
    msg.includes('not_found') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('resource_exhausted')
  );
}

/**
 * Deterministic local extractor used ONLY when GEMINI_API_KEY is not configured
 * or when demoMode is explicitly requested. Returns the exact same extraction schema
 * so postProcessor.js handles missing items, questions, and brief generation identically.
 */
function runHeuristicFallback(requestText) {
  const items = [];
  const usedQuotes = new Set();

  const pushItem = (item) => {
    const key = item.quote.toLowerCase();
    if (!item.quote || usedQuotes.has(key)) return;
    usedQuotes.add(key);
    items.push({
      id: `i${items.length + 1}`,
      english_quote: null,
      reason: null,
      question: null,
      ...item,
    });
  };

  // Project type match
  const typeMatch = requestText.match(
    /\b(e-?commerce website|mobile app(?:lication)?|saas (?:client )?portal|website|web app(?:lication)?|landing page)\b/i
  );
  if (typeMatch) {
    pushItem({
      category: 'project_type',
      status: 'confirmed',
      statement: `The project is a ${typeMatch[0].toLowerCase()}.`,
      quote: typeMatch[0],
    });
  }

  // Audience match
  const audMatch = requestText.match(/\b(our customers|gym members|account managers|users|clients)\b/i);
  if (audMatch) {
    pushItem({
      category: 'audience',
      status: 'confirmed',
      statement: `The project is for ${audMatch[0].toLowerCase()}.`,
      quote: audMatch[0],
    });
  }

  // Confirmed feature phrases
  const featureMatches = requestText.match(
    /\b(browse products|buy online|book classes|track workouts|message trainers|stripe payments)\b/gi
  );
  if (featureMatches) {
    for (const fm of featureMatches) {
      pushItem({
        category: 'features',
        status: 'confirmed',
        statement: `The project must support ${fm.toLowerCase()}.`,
        quote: fm,
      });
    }
  }

  // Vague terms -> unclear
  const vagueChecks = [
    {
      regex: /\bmodern\b/i,
      category: 'design_style',
      statement: 'The project should look modern.',
      reason: "Style words like 'modern' mean different things to different people.",
      question: 'Can you share one or two examples whose look you like?',
    },
    {
      regex: /\bASAP\b/i,
      category: 'deadline',
      statement: 'The work is needed ASAP.',
      reason: 'No calendar date or duration is given.',
      question: 'By what date do you need the project to be live?',
    },
    {
      regex: /\bsimple\b/i,
      category: 'design_style',
      statement: 'The project should be simple.',
      reason: "'Simple' does not specify which pages or features are expected.",
      question: 'What should the simplest useful version include?',
    },
    {
      regex: /\bfast\b/i,
      category: 'platform_tech',
      statement: 'The project should be fast.',
      reason: 'No measurable speed expectation is given.',
      question: "What does 'fast' mean for you, such as load speed or delivery time?",
    },
    {
      regex: /\buser-friendly\b/i,
      category: 'design_style',
      statement: 'The project should be user-friendly.',
      reason: 'Ease of use depends on who the users are and what they must do.',
      question: 'Who are your typical users, and what should they be able to do easily?',
    },
    {
      regex: /\bprofessional\b/i,
      category: 'design_style',
      statement: 'The project should look professional.',
      reason: "'Professional' is subjective without brand or style references.",
      question: 'Do you have brand guidelines or reference sites to follow?',
    },
    {
      regex: /\bclean\b/i,
      category: 'design_style',
      statement: 'The project should have a clean look.',
      reason: "'Clean' is subjective without layout references.",
      question: 'Can you share 1-2 layout references you like?',
    },
  ];

  for (const vc of vagueChecks) {
    const m = requestText.match(vc.regex);
    if (m) {
      pushItem({
        category: vc.category,
        status: 'unclear',
        statement: vc.statement,
        quote: m[0],
        reason: vc.reason,
        question: vc.question,
      });
    }
  }

  return {
    language: 'en',
    is_project_request: true,
    items,
    notes: null,
  };
}

export async function analyzeProjectRequest(requestText, { demoMode = false } = {}) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const primaryModel = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

  if (!apiKey || demoMode) {
    const rawDemo = runHeuristicFallback(requestText);
    const workbench = buildWorkbenchFromExtraction(rawDemo, requestText);
    return {
      analysisMode: apiKey ? 'demo-heuristic' : 'demo-no-key',
      model: apiKey ? 'heuristic-fallback' : 'heuristic-fallback (no GEMINI_API_KEY)',
      ...workbench,
    };
  }

  const ai = new GoogleGenAI({ apiKey });
  const candidateModels = [
    ...new Set([primaryModel, 'gemini-3.5-flash-lite', 'gemini-2.5-flash']),
  ];

  let response = null;
  let usedModel = primaryModel;
  let lastError = null;

  for (const candidate of candidateModels) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        response = await ai.models.generateContent({
          model: candidate,
          contents: buildUserPrompt(requestText),
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: ANALYSIS_SCHEMA,
            temperature: 0.1,
          },
        });
        usedModel = candidate;
        break;
      } catch (err) {
        lastError = err;
        if (!isRetryableModelError(err)) {
          throw err;
        }
        // Skip extra retry on 404 and move straight to next candidate model
        if (err?.status === 404 || String(err?.message || '').includes('404')) {
          break;
        }
        if (attempt === 0) {
          await sleep(1000);
        }
      }
    }
    if (response) break;
  }

  if (!response) {
    if (isRetryableModelError(lastError)) {
      throw new Error(
        'Gemini is temporarily experiencing high demand. Please wait a few seconds and click Analyse Request again, or enable Demo Heuristic mode.'
      );
    }
    throw lastError || new Error('Failed to get a response from Gemini.');
  }

  const text = response.text;
  if (!text) {
    throw new Error('Empty response received from Gemini API.');
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Gemini API returned malformed JSON.');
  }

  const workbench = buildWorkbenchFromExtraction(parsed, requestText);
  return {
    analysisMode: 'gemini-live',
    model: usedModel,
    ...workbench,
  };
}

const VERIFY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    status: { type: Type.STRING, enum: ['confirmed', 'unclear', 'missing'] },
    reason: { type: Type.STRING },
    statement: { type: Type.STRING, nullable: true },
  },
  required: ['status', 'reason'],
};

/**
 * Verifies a user's clarification input for a specific requirement using Gemini
 * (with strict rejection of placeholders like "# pages", gibberish, or vague words).
 */
export async function verifyClarificationInput({
  findingTitle,
  category,
  userInput,
  demoMode = false,
}) {
  const trimmed = String(userInput || '').trim();
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const primaryModel = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

  // Fast deterministic guard for empty or obvious placeholder symbols before even calling AI
  if (
    !trimmed ||
    trimmed.length < 2 ||
    /^[^a-zA-Z0-9]+$/.test(trimmed) ||
    /^(#|tbd|tbc|n\/a|none|na|test|xxx|\?+)$/i.test(trimmed) ||
    /^#\s*\w+$/i.test(trimmed)
  ) {
    return {
      status: 'missing',
      reason: `"${trimmed || 'Empty input'}" is a placeholder or incomplete text, not a concrete requirement.`,
      statement: null,
    };
  }

  if (!apiKey || demoMode) {
    const lower = trimmed.toLowerCase();
    if (/\b(asap|soon|modern|simple|fast|user-friendly|clean|professional|maybe|few|some)\b/i.test(lower)) {
      return {
        status: 'unclear',
        reason: `"${trimmed}" contains vague wording. Provide a specific number, date, or concrete list.`,
        statement: null,
      };
    }
    return {
      status: 'confirmed',
      reason: 'Concrete detail provided.',
      statement: trimmed,
    };
  }

  const ai = new GoogleGenAI({ apiKey });
  const candidateModels = [
    ...new Set([primaryModel, 'gemini-3.5-flash-lite', 'gemini-2.5-flash']),
  ];

  const prompt = `Requirement: "${findingTitle}" (Category: ${category})
User entered clarification: "${trimmed}"

Does this input provide a concrete, unambiguous, valid answer for this requirement?`;

  for (const candidate of candidateModels) {
    try {
      const response = await ai.models.generateContent({
        model: candidate,
        contents: prompt,
        config: {
          systemInstruction: CLARIFICATION_VERIFY_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: VERIFY_SCHEMA,
          temperature: 0.1,
        },
      });
      const parsed = JSON.parse(response.text);
      return {
        status: ['confirmed', 'unclear', 'missing'].includes(parsed.status)
          ? parsed.status
          : 'unclear',
        reason: parsed.reason || 'Evaluated by AI.',
        statement: parsed.statement || null,
      };
    } catch (err) {
      if (!isRetryableModelError(err)) {
        throw err;
      }
    }
  }

  throw new Error('Unable to verify input with Gemini right now. Please try again.');
}
