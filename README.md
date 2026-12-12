# BriefReady

From vague project requests to clear, evidence-backed briefs.

## Stack
- **Frontend:** React, Vite, Tailwind CSS, jsPDF
- **Backend:** Node.js, Express, Google Gemini API (`@google/genai`)
- **Privacy:** Stateless session-only processing (no database storage of client requests)

## Setup & Run

1. Add your Google Gemini API key to `server/.env`:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-2.5-flash
   ```
   *(If `GEMINI_API_KEY` is left blank, BriefReady runs in Demo Heuristic mode so you can still test the full workflow.)*

2. Start both the API server and React client:
   ```bash
   npm run dev
   ```
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:5001
