import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import {
  analyzeProjectRequest,
  verifyClarificationInput,
} from './services/geminiService.js';
import { SAMPLE_REQUESTS } from './data/samples.js';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env'), override: true });

const app = express();
app.set('trust proxy', 1);

const PORT = process.env.PORT || 5001;
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes('*') || allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    methods: ['GET', 'POST', 'OPTIONS'],
  })
);
app.use(express.json({ limit: '13mb' }));

const analyzeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many analysis requests. Please wait a few minutes before trying again.',
  },
});

app.get('/', (_req, res) => {
  res.json({ status: 'ok', service: 'BriefReady API' });
});

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    model: process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
    storagePolicy: 'stateless-session-only',
  });
});

app.get('/api/samples', (_req, res) => {
  res.json({ samples: SAMPLE_REQUESTS });
});

app.post('/api/analyze', analyzeLimiter, async (req, res) => {
  try {
    const { requestText, demoMode } = req.body || {};

    if (typeof requestText !== 'string') {
      return res.status(400).json({ error: 'requestText must be a string.' });
    }

    const trimmed = requestText.trim();
    if (trimmed.length < 10) {
      return res
        .status(400)
        .json({ error: 'Please provide at least 10 characters of project request text.' });
    }

    if (trimmed.length > 15000) {
      return res
        .status(400)
        .json({ error: 'Request text exceeds the 15,000-character limit.' });
    }

    const result = await analyzeProjectRequest(trimmed, { demoMode: Boolean(demoMode) });
    return res.json(result);
  } catch (err) {
    console.error('[BriefReady API Error]:', err.message);
    return res.status(502).json({
      error:
        err.message ||
        'Unable to complete requirement analysis. Please check your API configuration or try again.',
    });
  }
});

app.post('/api/extract-file', analyzeLimiter, async (req, res) => {
  try {
    const { fileName, data, mimeType } = req.body || {};
    if (typeof data !== 'string' || data.length > 12_000_000) {
      return res.status(400).json({ error: 'Please select a file smaller than 9 MB.' });
    }
    const ext = path.extname(String(fileName || '')).toLowerCase();
    let text = '';
    if (['.txt', '.md'].includes(ext)) text = Buffer.from(data, 'base64').toString('utf8');
    else if (ext === '.docx') {
      const result = await mammoth.extractRawText({ buffer: Buffer.from(data, 'base64') });
      text = result.value;
    } else if (ext === '.pdf') {
      const parser = new PDFParse({ data: Buffer.from(data, 'base64') });
      try { const result = await parser.getText(); text = result.text; }
      finally { await parser.destroy(); }
    } else return res.status(415).json({ error: 'Supported formats: PDF, DOCX, TXT, and MD.' });
    if (!text.trim()) return res.status(422).json({ error: 'No readable text found in that file.' });
    return res.json({ text: `[Source: ${String(fileName).replace(/[\r\n\[\]]/g, '')}]\n${text.trim()}` });
  } catch (err) {
    return res.status(400).json({ error: `Could not read file: ${err.message}` });
  }
});

app.post('/api/verify-clarification', analyzeLimiter, async (req, res) => {
  try {
    const { findingTitle, category, userInput, demoMode } = req.body || {};
    if (typeof userInput !== 'string') {
      return res.status(400).json({ error: 'userInput must be a string.' });
    }
    const verdict = await verifyClarificationInput({
      findingTitle: String(findingTitle || 'Requirement'),
      category: String(category || 'Scope'),
      userInput,
      demoMode: Boolean(demoMode),
    });
    return res.json(verdict);
  } catch (err) {
    console.error('[BriefReady Verify Error]:', err.message);
    return res.status(502).json({
      error: err.message || 'Unable to verify clarification input.',
    });
  }
});

app.use((err, _req, res, _next) => {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Payload too large. Keep request text under 15,000 characters.' });
  }
  return res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, () => {
  const geminiReady = Boolean(process.env.GEMINI_API_KEY?.trim());
  console.log(
    `BriefReady API listening on http://localhost:${PORT} (Gemini: ${geminiReady ? 'configured' : 'demo mode'})`
  );
});
