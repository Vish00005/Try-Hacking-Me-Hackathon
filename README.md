# BriefReady

> **Turn vague client requests into clear, evidence-backed project briefs — so nothing is silently assumed.**

BriefReady is an evidence-backed requirement clarification workbench for freelancers, agencies, and product teams. Paste or dictate an informal client email, chat message, or project note, and BriefReady separates **Confirmed** facts (with verified source quotes) from **Unclear** wording and **Missing** decisions—guiding you through human review before exporting a client-ready brief.

---

## Table of Contents

- [Key Features](#key-features)
- [How It Works (Architecture)](#how-it-works-architecture)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
- [Deploying Frontend & Backend Separately](#deploying-frontend--backend-separately)
- [Security & Privacy](#security--privacy)

---

## Key Features

- **Evidence-Backed Extraction & Quote Verification**
  Every extracted requirement is checked against the original request text (`verifyQuoteInSource`). Claims without a verified source quote are automatically downgraded for human review rather than silently accepted as confirmed.
- **Vague Wording & Contradiction Detection**
  Flags ambiguous terms (e.g. _"ASAP"_, _"modern"_, _"simple"_, _"user-friendly"_) and surfaces potential scope contradictions (e.g. _"lightweight internal portal"_ vs. _"enterprise-grade custom billing + white-label mobile app"_).
- **Guided 3-Step Review Workbench**
  1. **Clarify Findings** — Filter by `All`, `Confirmed`, `Unclear`, or `Missing`; click any finding to highlight its exact quote in the original request; provide concrete details (verified live by AI or demo heuristic) or add/remove requirements.
  2. **Edit Brief & Checklist** — Live-synced structured brief (`Overview`, `Target Users`, `Timeline`, `Responsibilities`, `Acceptance Criteria`), `Confirmed Deliverables`, `Open Scope Decisions (To Be Confirmed)`, and an interactive readiness checklist.
  3. **Approve & Export** — Human approval gate with optional reviewer name, unresolved contradiction warnings, **PDF export** (`jsPDF`), **Markdown copy**, and **Client Questions copy**.
- **Prioritised Clarification Questions & Risk Analysis**
  Generates high/medium/low-priority client questions (editable, copyable individually or as a full list) alongside project risk cards across scope, timeline, cost, and dependencies.
- **Inline Request Editing & Re-analysis**
  Edit the preserved original request directly in the Source Pane and re-run analysis to update findings, completeness score, and brief fields.
- **Voice Typing & Built-in Samples**
  Includes browser-based **Voice Typing** (`SpeechRecognition` / `webkitSpeechRecognition`) and 3 built-in sample requests (`Modern E-Commerce Site`, `Client Portal (With Conflict)`, `Mobile Fitness App`).
- **Dual Mode: Live Gemini AI or Local Demo Heuristic**
  Works with Google Gemini (`@google/genai`, default `gemini-2.5-flash`) with automatic retry handling, or falls back to a deterministic local Demo Heuristic mode when `GEMINI_API_KEY` is omitted or toggled in the UI.
- **Responsive Design**
  Desktop side-by-side split-screen workbench (`SourcePane` + tabbed workbench) and a mobile/tablet layout with a collapsible `Original Request & Metrics` drawer and horizontally scrollable tabs.
- **Stateless & Session-Only**
  No database persistence—submitted requests and generated briefs live strictly in session memory and clear on reset or tab close.

---

## How It Works (Architecture)

```mermaid
flowchart LR
    A[Client Request / Voice Input] --> B[Express API /api/analyze]
    B --> C{GEMINI_API_KEY?}
    C -- Yes & Live Mode --> D[Google Gemini Structured JSON]
    C -- No / Demo Mode --> E[Local Demo Heuristic]
    D --> F[postProcessor.js]
    E --> F
    F --> G[evidenceValidator.js\nVerify Quotes & Downgrade Unverified]
    G --> H[React Workbench\nFindings · Questions · Brief · Export]
```

1. **Intake (`IntakeView.jsx`)**: Accepts 10–15,000 characters of project request text (typed, pasted, dictated via Voice Typing, or loaded from `/api/samples`).
2. **Structured Extraction (`geminiService.js`)**: Calls Google Gemini with a strict JSON schema (`ANALYSIS_SCHEMA`) across 16 requirement categories (`project_type`, `audience`, `pages_screens`, `features`, `content`, `design_style`, `platform_tech`, `deadline`, `budget_payment`, `responsibilities`, `definition_of_done`, `revisions_support`, `ecommerce_payment`, `ecommerce_shipping`, `ecommerce_catalogue`, `other`), or runs the deterministic heuristic fallback.
3. **Post-Processing & Evidence Validation (`postProcessor.js`, `evidenceValidator.js`)**: Verifies quoted substrings against the original text, computes completeness coverage and AI confidence, detects contradictions and vague terms, generates prioritised questions/risks, and builds the initial brief and checklist.
4. **Clarification Verification (`/api/verify-clarification`)**: When a reviewer fills in an unclear/missing finding or adds a new requirement, the backend verifies whether the input is concrete enough to mark `confirmed` or still needs specificity.
5. **Human Approval & Export (`ReviewExportTab.jsx`, `exportBrief.js`)**: Unresolved items remain explicitly labeled `"To be confirmed"` until clarified; exporting to PDF or Markdown requires explicit reviewer sign-off.

---

## Tech Stack

| Layer        | Technologies                                                                                |
| :----------- | :------------------------------------------------------------------------------------------ |
| **Frontend** | React 19, Vite 6, Tailwind CSS 4 (`@tailwindcss/vite`), Lucide React, jsPDF                 |
| **Backend**  | Node.js (ESM), Express 4, `@google/genai`, `cors`, `helmet`, `express-rate-limit`, `dotenv` |
| **Tooling**  | `concurrently` (runs API + Web dev servers together)                                        |

---

## Project Structure

```text
.
├── package.json                        # Root scripts (dev, build, start)
├── client/
│   ├── .env.example                    # Frontend env template (VITE_API_URL)
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js                  # Vite config + /api proxy to localhost:5001
│   └── src/
│       ├── App.jsx                     # Main state, API calls, split-pane & tabs
│       ├── main.jsx
│       ├── index.css                   # Tailwind v4 + base typography/scrollbars
│       ├── components/
│       │   ├── Header.jsx              # Top bar, session badge, mode badge, reset
│       │   ├── IntakeView.jsx          # Request input, voice typing, samples
│       │   ├── SourcePane.jsx          # Original request, edit & re-check, metrics
│       │   ├── FindingsTab.jsx         # Confirmed/Unclear/Missing + contradictions
│       │   ├── QuestionsRisksTab.jsx   # Prioritised questions & risk analysis
│       │   ├── BriefChecklistTab.jsx   # Editable brief fields & readiness checklist
│       │   └── ReviewExportTab.jsx     # Human approval gate, PDF & Markdown export
│       └── utils/
│           ├── api.js                  # apiUrl() helper using VITE_API_URL
│           └── exportBrief.js          # Markdown formatter & jsPDF generator
└── server/
    ├── .env.example                    # Backend env template
    ├── package.json
    └── src/
        ├── index.js                    # Express app, CORS, Helmet, rate limit, routes
        ├── data/
        │   └── samples.js              # Built-in sample client requests
        ├── prompts/
        │   └── analysisPrompt.js       # Gemini system/user/clarification prompts
        └── services/
            ├── geminiService.js        # Gemini API integration + retry & demo mode
            ├── postProcessor.js        # Workbench builder, scoring, brief synthesis
            └── evidenceValidator.js    # Quote verification & output sanitization
```

---

## Getting Started

### Prerequisites

- **Node.js** 18+ (ESM + native `node --watch`)
- **npm** 9+
- Optional: A **Google Gemini API key** (if omitted, BriefReady runs in Demo Heuristic mode)

### Installation

Install dependencies for the root, server, and client:

```bash
npm install
npm install --prefix server
npm install --prefix client
```

### Local Configuration

1. Copy `server/.env.example` to `server/.env`:
   ```bash
   cp server/.env.example server/.env
   ```
2. Optionally add your `GEMINI_API_KEY` to `server/.env`.

### Run Locally

Start both the Express API (`http://localhost:5001`) and the Vite dev server (`http://localhost:5173`):

```bash
npm run dev
```

Vite automatically proxies `/api/*` requests to `http://localhost:5001` during local development.

### Other Root Scripts

- `npm run build` — Builds the production frontend bundle (`client/dist`).
- `npm run start` — Starts the production Express server (`server/src/index.js`).

---

## Environment Variables

### Backend (`server/.env`)

| Variable         | Default                 | Description                                                                                                                                                   |
| :--------------- | :---------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `PORT`           | `5001`                  | Port the Express server listens on.                                                                                                                           |
| `CLIENT_ORIGIN`  | `http://localhost:5173` | Allowed CORS origin(s). Supports a comma-separated list (e.g. `https://app.vercel.app,http://localhost:5173`). Trailing slashes are normalized automatically. |
| `GEMINI_API_KEY` | _(empty)_               | Google Gemini API key. When empty, the backend uses Demo Heuristic mode.                                                                                      |
| `GEMINI_MODEL`   | `gemini-2.5-flash`      | Gemini model identifier.                                                                                                                                      |

### Frontend (`client/.env`)

| Variable       | Default   | Description                                                                                                                      |
| :------------- | :-------- | :------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_URL` | _(empty)_ | Base URL of the deployed backend (e.g. `https://briefready-api.onrender.com`). Leave empty locally to use the Vite `/api` proxy. |

---

## API Reference

All `POST` analysis/verification endpoints are rate-limited to **40 requests per 15 minutes** per IP (`express-rate-limit`), with a **50 KB** JSON body limit.

| Method | Endpoint                    | Description                                                                                                                                                                     |
| :----- | :-------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET`  | `/`                         | Root status check (`{ status: "ok", service: "BriefReady API" }`).                                                                                                              |
| `GET`  | `/api/health`               | Returns server status, `geminiConfigured`, active `model`, and `storagePolicy` (`stateless-session-only`).                                                                      |
| `GET`  | `/api/samples`              | Returns the 3 built-in sample project requests.                                                                                                                                 |
| `POST` | `/api/analyze`              | Analyzes `{ requestText, demoMode }` (`requestText` must be 10–15,000 chars) and returns findings, contradictions, vague terms, questions, risks, metrics, and the draft brief. |
| `POST` | `/api/verify-clarification` | Verifies `{ findingTitle, category, userInput, demoMode }` and returns whether the clarification is concrete enough to mark as `confirmed`.                                     |

---

## Deploying Frontend & Backend Separately

BriefReady is configured for split deployment (e.g., **Frontend** on Vercel/Netlify/Cloudflare Pages and **Backend** on Render/Railway/Fly.io):

1. **Deploy the Backend (`server`)**
   - Root directory: `server` (or run `npm run start --prefix server`)
   - Set environment variables:
     - `CLIENT_ORIGIN=https://<your-frontend-domain>`
     - `GEMINI_API_KEY=<your-key>` _(optional)_
   - Note: `app.set('trust proxy', 1)` is enabled in `server/src/index.js` so `express-rate-limit` works behind cloud reverse proxies.

2. **Deploy the Frontend (`client`)**
   - Root directory: `client`
   - Build command: `npm run build` | Output directory: `dist`
   - Set environment variable **before building**:
     - `VITE_API_URL=https://<your-backend-domain>`
   - > **Important:** Vite inlines `VITE_*` environment variables at **build time**. If you add or change `VITE_API_URL`, trigger a fresh frontend rebuild/redeploy.

---

## Security & Privacy

- **Stateless Processing**: No database is connected; client requests and briefs exist only in browser/request memory.
- **HTTP Hardening**: Uses `helmet` for security headers, strict `cors` origin validation, JSON payload size limits (`50kb`), and `express-rate-limit` on AI endpoints.
- **Evidence Discipline**: AI-generated findings without a verified quote from the original request are automatically downgraded so nothing is presented as confirmed without source evidence.
