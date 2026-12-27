# Germany Jobs Self Prompt Structure

**Live GUI (GitHub Pages):** https://vishvesprabakar.github.io/germany-jobs-self-prompt-structure/  
**Direct Link to Stage 3:** https://vishvesprabakar.github.io/germany-jobs-self-prompt-structure/#prompt-3

An original, open-source, full-stack **4-Stage CV Optimization Prompt Workbench & Diagnostic Backend** tailored to German (`DACH`) recruiting, formatting, and ATS standards. Runs seamlessly **both on GitHub Pages** (client-side browser engine + `localStorage`) and **full-stack locally/on a Node host** (`Node.js + Express 5 + SQLite + optional Gemini API`).

## Key Capabilities

- **4-Stage Guided Prompt Architecture** (`#prompt-1` through `#prompt-4`):
  1. **First-Pass German Recruiter Triage:** Simulates an 8-second recruiter screening lens for your target role.
  2. **German Role Title & Keyword Mapping:** Benchmarks up to 3 German/English job ads to align titles, bilingual headers, job-board search strings, and missing ATS keywords.
  3. **Two-Turn Impact Quantification Coach:** Classifies recent experience bullets (`Duty` vs `Outcome`), asks targeted quantification questions first, and rewrites answered bullets without inventing numbers.
  4. **German Market & ATS Compliance Check:** Audits your CV against 10 DACH hiring norms (1–2 page budget, reverse chronology, `MM/YYYY` precision, CEFR `A1–C2` languages, cultural/privacy hygiene, availability, and single-column PDF structure).
- **Real Backend Process (`Node.js + Express 5 + SQLite`):**
  - **SQLite Persistence (`node:sqlite`):** Saves sessions, scrubbed CV text, pasted job postings, Stage 3 quantification answers, completion checkmarks, and stage run history locally in `data/workbench.db`.
  - **Server-Side PII Redactor (`POST /api/cv/sanitize`):** Automatically strips emails, phone numbers, German street/PLZ addresses, dates of birth, and ID numbers while flagging non-German resume fields (family names, caste, marital status, declaration lines).
  - **Dual-Mode Execution (`POST /api/stages/:id/run`):**
    - Works **out-of-the-box with zero API keys** via the built-in deterministic German CV & job-ad heuristic engine.
    - Optionally supports live **Google Gemini API** execution (`@google/genai` Interactions API, default `gemini-helium`, including stateful Turn 2 via `previous_interaction_id`) when `GEMINI_API_KEY` is set in `.env`.
  - **Session Export (`GET /api/sessions/:id/export`):** Downloads your customized prompt pack, privacy redaction report, and stage outputs as `.md` or `.json`.
- **Configurable Owner & Legal Imprint:**
  - Site name, owner website redirect URL, registration imprint, WhatsApp contact, and copyright holder are cleanly configured via `.env` and served from `/api/site-meta`.

## Tech Stack

- **Backend:** Node.js (`>= 22` / built-in `node:sqlite`), Express 5, Helmet, dotenv, `@google/genai`
- **Frontend:** Vanilla HTML5, CSS3, ES2022 JS (safe escaped Markdown renderer, scroll-spy sticky pill navigation, one-click clipboard copy, interactive Stage 3 coach, legal policy dialogs)
- **Testing:** Built-in `node:test` & `node:assert/strict`

## Quick Start

```bash
git clone https://github.com/vishvesprabakar/germany-jobs-self-prompt-structure.git
cd germany-jobs-self-prompt-structure
npm install
cp .env.example .env   # Optional: configure GEMINI_API_KEY or owner imprint details
npm start
```

Open `http://127.0.0.1:3000` (or jump straight to `http://127.0.0.1:3000/#prompt-3`).

## Environment Variables (`.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP server port |
| `HOST` | `127.0.0.1` | Bind host |
| `DB_PATH` | `./data/workbench.db` | SQLite database path |
| `SITE_NAME` | `Germany Jobs Self Prompt Structure` | Header/footer site branding |
| `OWNER_NAME` | `Vishves Prabakar` | Site operator display name |
| `OWNER_SITE_URL` | `https://github.com/vishvesprabakar` | Official owner website link in footer |
| `OWNER_REGISTRATION_ADDRESS` | Operator Imprint placeholder | Legal registration / Impressum text |
| `OWNER_WHATSAPP_NUMBER` | *(empty)* | Digits-only WhatsApp number (e.g. `491700000000`) |
| `COPYRIGHT_HOLDER` | `Vishves Prabakar` | Copyright owner name |
| `GEMINI_API_KEY` | *(empty)* | Optional Gemini API key for live LLM stage runs |
| `GEMINI_MODEL` | `gemini-helium` | Gemini model used when `GEMINI_API_KEY` is set |

## Running Tests

```bash
npm test
```

## API Endpoints

- `GET /api/health` — Backend & engine readiness check
- `GET /api/site-meta` — Branding, copyright policy, registration imprint, WhatsApp & owner redirect URL
- `GET /api/prompts` — Stage catalog & default templates
- `POST /api/cv/sanitize` — PII scrubbing & German CV hygiene scan
- `POST /api/sessions` / `GET /api/sessions/:id` / `PATCH /api/sessions/:id` / `DELETE /api/sessions/:id` — Session persistence
- `POST /api/sessions/:id/stages/:stageId/complete` — Mark stage completed
- `POST /api/prompts/render` — Render stage prompt with dynamic variables
- `POST /api/stages/:stageId/run` — Execute Stage 1–4 (`local-heuristic` or `gemini-api`)
- `GET /api/sessions/:id/export?format=md|json` — Download session dossier

## License & Original Authorship

Licensed under the [MIT License](LICENSE). All code, visual styling, custom SVG graphics, prompt wording, and backend diagnostics were authored independently from scratch.
