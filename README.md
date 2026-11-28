# Blood Dispatch — voice-first emergency blood donor PWA (India)

> Hackathon prototype for **India Runs on Voice** (Scaler × Wispr Flow) — theme: **Healthcare access**. Working name.

A patient's family member at a hospital blood bank scans a QR code, **speaks one sentence in Hindi / Hinglish / Marathi / Gujarati / English** ("MY Hospital mein 2 unit O-negative chahiye"), confirms the spoken read-back, and nearby verified donors of the **exact blood group** get an alert. Donors tap **Haan**, the attendant and the blood bank console update live, and the request closes itself when enough donors confirm. No login, no typing, no app download.

## Quick start

Requirements: Docker Desktop. **No `.env` file and no API keys are needed.**

```bash
docker compose up --build
```

| Service | URL |
|---|---|
| PWA | http://localhost:3000 |
| API health | http://localhost:4000/api/health |
| MongoDB | mongodb://localhost:27017/blood |

Features that need external keys (real WhatsApp, real voice calls, Sarvam speech) show **"key not set"** and fall back to simulation. See `.env.example`.

> Voice input uses the browser's Web Speech API — use **Chrome or Edge**. Mic and GPS need `localhost` or HTTPS.

## Local development

```bash
npm install                 # repo root (npm workspaces)
docker compose up -d mongo  # database only
npm run dev:api             # API on :4000 (hot reload)
npm run dev:web             # PWA on :3000 (hot reload)
npm run typecheck && npm test
```

## Repo layout

```
apps/web          Next.js PWA (attendant voice flow, donor pages, blood bank console)
apps/api          Express + Socket.io + MongoDB (matching, dispatch, live updates)
packages/shared   Shared types, zod schemas, enums (the API contract in code)
docs/             Plan, contract, roadmap, workflow, task files
```

## Docs

- [Project plan](docs/PROJECT_PLAN.md) — what we are building
- [Contract](docs/CONTRACT.md) — API, socket events, data models (source of truth)
- [Roadmap](docs/ROADMAP.md) — timeline, owners, milestones
- [Workflow](docs/WORKFLOW.md) — setup, branches, PRs
- [Agent rules](AGENTS.md) — rules for every AI agent working in this repo

## Team

Adarsh (lead, frontend) · Kushagra (backend)
