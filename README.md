<div align="center">

<img src="docs/assets/haan-mark.svg" alt="Haan" width="88" />

# Haan

**Speak a blood request. Matching donors answer.**

Voice-first emergency blood dispatch for Indian hospitals. One sentence in Hindi, Hinglish, Marathi, Gujarati or English, and eligible donors nearby are alerted, accept with one tap, and the request closes itself.

*Built for **India Runs on Voice** (Scaler × Wispr Flow), Round 2 · Theme: Healthcare access*

### 🔴 Live demo: [haan.adarzhpawar.workers.dev](https://haan.adarzhpawar.workers.dev)

Try it in Chrome or Edge — no install, no login. Speak a blood request and watch matching donors answer.

<br />

<img src="docs/assets/screens/1-home.png" alt="Home" width="230" />&nbsp;&nbsp;
<img src="docs/assets/screens/2-idle.png" alt="Ready to listen" width="230" />&nbsp;&nbsp;
<img src="docs/assets/screens/3-listening.png" alt="Listening" width="230" />

</div>

---

## Try it live

**Live demo: https://haan.adarzhpawar.workers.dev**

Open it in Chrome or Edge on any phone or laptop, allow the microphone, and speak one sentence — for example *"2 unit O negative chahiye, slip 4821."* The full flow (speak → read-back → donor matching → live confirmation → auto-close) runs in the browser. Anything that would need an external API key shows "key not set" and is simulated, so the live demo never breaks.

To run it yourself instead: `docker compose up --build`, then open http://localhost:3000.

## The problem

When a patient needs blood, the family is handed a requisition slip and sent to find donors themselves, by phone and WhatsApp groups, while the clock runs. About 30% of the blood India collects (roughly 4 million of 14.6 million units a year) comes from these "replacement" donors. The person at the counter is stressed, often not fluent in typing English, and holding a phone in one hand.

## What Haan does

1. **Speak.** The attendant scans the hospital's QR code and says one sentence: *"2 unit O negative chahiye, slip 4821."* No login, no forms, no app to install.
2. **Confirm.** Haan asks one short spoken question for anything missing, then reads the request back with the Rh factor spelled out: *"O negative, 2 units, whole blood, slip 4821. Sahi hai?"*
3. **Dispatch.** Only donors who can actually donate are alerted: the **exact same blood group**, **within 5 km**, **at least 90 days** since their last donation, and available.
4. **Close.** Donors tap **Haan** on their alert. The attendant sees names, distance and ETA update live, and the request closes automatically when enough donors confirm. The blood bank console sees all of it in real time.

## Why voice

The attendant's whole flow is voice: the request, the follow-up questions and the confirmation are spoken in the user's own language, and the app speaks back. Tapping is only a fallback.

- **Five languages**, including mixed Hinglish, in Devanagari, Gujarati and Latin script.
- **Medical words** that speech engines get wrong ("platelets", "plasma", "O positive") are recovered with a script-independent phonetic matcher and fuzzy matching, so a mis-heard word does not send the wrong request.
- **Noise and mistakes are handled, not guessed at.** Low-confidence audio gets a "speak closer to the phone" prompt; an unrecognised answer re-asks only that field; after repeated failures a large tap grid appears. Haan never invents a blood group.

## Run it (one command, no keys)

Requirements: Docker Desktop. **No `.env` file and no API keys are needed.**

```bash
docker compose up --build
```

| Service | URL |
|---|---|
| App | http://localhost:3000 |
| API health | http://localhost:4000/api/health |
| MongoDB | mongodb://localhost:27017/blood |

Open the app in **Chrome or Edge** (the browser speech APIs are used). The microphone works on `localhost` and on HTTPS. Anything that would need an external key (real WhatsApp, real voice calls, Sarvam speech) shows **"key not set"** and falls back to simulation, so the demo never breaks. See [`.env.example`](.env.example) for every variable.

**Try it without a backend:** `http://localhost:3000/?mock=1&h=my-hospital` runs the attendant screens against an in-memory mock API.

## Status (30 Nov)

| Area | State |
|---|---|
| Voice engine: speech in/out, multilingual parser, 6-state conversation machine | Done, 332 unit tests |
| Backend: 21 endpoints, donor matching, simulated WhatsApp + call fallback, Socket.io live updates, blood bank endpoints, seed data | Done, 55 tests, CI green |
| Attendant screens: Home, Ready, Listening, Confirming | Done |
| Attendant screens: Dispatching, Closed | In progress |
| Donor alert page, donor sign-up, blood bank console UI | In progress |
| Installable PWA, performance pass, public live link | Planned |

The full conversation and dispatch logic is built and tested; the remaining work is the screens on top of it. Design source files are in [`docs/design/`](docs/design/).

## How matching works

A donor is alerted only if **all** of these hold:

| Rule | Detail |
|---|---|
| Exact blood group | An O− request goes only to O− donors |
| Within 5 km | MongoDB `2dsphere` geo query around the hospital |
| Last donated ≥ 90 days ago | Or never |
| Available | Not already helping another request, not declined in the last 24 h |

The blood bank console shows the funnel for every request, for example *"5 O− donors in the city → 4 within 5 km → 3 eligible → 3 alerted"*, so staff can see why a donor was or was not contacted. A donor who accepts one request cannot accept a second at the same time.

**Anti-fake checks:** the attendant's location must be within 500 m of the hospital (with an explicit demo bypass), the slip number is format-checked and verified by blood bank staff, and duplicate requests are blocked.

**Privacy:** a donor's location is never shown to the attendant, only distance and ETA. A donor's phone number is shared only after they tap Haan. There are no cash rewards or referral payments: donation stays voluntary and unpaid.

## Architecture

```mermaid
flowchart LR
  A[Attendant phone<br/>voice + Next.js PWA] -- REST + Socket.io --> API[Express API]
  D[Donor phone<br/>alert page] -- REST + Socket.io --> API
  C[Blood bank console] -- REST + Socket.io --> API
  API --> DB[(MongoDB<br/>2dsphere geo index)]
  API -. key set .-> W[WhatsApp / voice calls]
  API -. no key .-> S[Simulated alerts]
```

| Layer | Choice |
|---|---|
| Web | Next.js 16 (App Router), React 19, Tailwind 4, XState v5 |
| Voice | Browser Web Speech API (speech-to-text) and speechSynthesis (text-to-speech); no keys |
| API | Express 5, Socket.io, Mongoose, zod |
| Data | MongoDB with a `2dsphere` index, seeded at startup (5 Indore hospitals, 15 donors) |
| Shared | `@app/shared`: one set of types and zod schemas used by both apps |
| Run | `docker compose up`: `web`, `api`, `mongo` |

### Third-party dependencies and what happens without them

| Dependency | Used for | Without it |
|---|---|---|
| Browser Web Speech API | Speech in and out | Chrome/Edge only; tap fallback in other browsers |
| WhatsApp Business API | Donor alerts | Simulated, logged in the activity feed |
| Exotel / Twilio voice | Call fallback if a donor is silent | Simulated call |
| Sarvam / Bhashini speech | Optional higher-accuracy Indian-language speech | Browser speech is used |
| MongoDB Atlas, Vercel, Render | Optional public live link | Everything runs locally with Docker |

## Develop

```bash
npm install                 # from the repo root (npm workspaces)
docker compose up -d mongo  # database only
npm run dev:api             # API on :4000
npm run dev:web             # app on :3000
npm run typecheck && npm test
```

```
apps/web          Next.js app: voice flow, attendant screens (donor pages and console coming)
apps/api          Express + Socket.io + MongoDB: matching, dispatch, live updates
packages/shared   Shared types, zod schemas and enums (the API contract in code)
docs/             Plan, API contract, roadmap, design files, task specs
```

More: [Project plan](docs/PROJECT_PLAN.md) · [API contract](docs/CONTRACT.md) · [Roadmap](docs/ROADMAP.md) · [Design brief](docs/design/BRIEF.md) · [Agent rules](AGENTS.md)

## Team

**Adarsh** (lead, frontend and voice) · **Kushagra** (backend)

Built with AI coding agents (Claude Code and Antigravity) under the rules in [AGENTS.md](AGENTS.md): small branches, a shared API contract, and a human review on every pull request.
