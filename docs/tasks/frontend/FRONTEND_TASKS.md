# Frontend + lead tasks (Adarsh, with Claude Code)

> UI gate: **no visual component, page layout, style or animation is built until Adarsh gives references** (`docs/design/`). Until then, everything below is headless logic, tests, or the unstyled `/dev` harness.

| ID | Task | When | Depends on |
|---|---|---|---|
| A00 | ✅ S0 scaffold (monorepo, Docker, CI, shared, skeletons) | Sat 18:30–22:00 | – |
| A01 | ✅ Voice engine (headless) | Sat night | A00 |
| A02 | ✅ Indian-speech parser (+ A02b fuzzy/phonetic) + tests | Sat night | A00 |
| A03 | ✅ Attendant state machine (6 states) + tests | Sat night / Sun am | A01, A02 |
| A04 | ✅ Dialogue copy (hi / Hinglish / mr / gu / en) | Sun am | A03 |
| A05 | ✅ API + socket client with mock mode | Sat night | A00 |
| A06 | ✅ `/dev` harness (unstyled) | Sun am | A03, A05 |
| A07 | UI from references: a) attendant b) donor pages c) console | Sun 10:00 → Mon 09:00 | refs |
| A08 | PWA: Serwist, manifest, icons, install, offline shell, QR codes | Sun night | A07a |
| A09 | Performance pass | Mon 12:00–14:00 | A07 |
| A10 | Integration, HTTPS demo, Vercel deploy, video, deck final, submit | Mon | all |

---

## A00 — S0 scaffold (must be perfect before Kushagra starts)

- **npm workspaces**: root `package.json` with `apps/*`, `packages/*`; root scripts `typecheck`, `test`, `lint`.
- **`packages/shared`** (`@app/shared`): enum arrays (`BLOOD_GROUPS`, `COMPONENTS`, `LANGUAGES`, `REQUEST_STATUSES`, `VERIFICATIONS`, `LOCATION_CHECKS`, `ALERT_STATUSES`, `DONOR_PROGRESS`, `ACTIVITY_TYPES`, `LAST_DONATED`), zod schemas (`CreateRequestBodySchema`, `JoinDonorBodySchema`, `RespondBodySchema`, `ProgressBodySchema`), all DTO types from CONTRACT §3, `maskPhone`, `etaMinutes`. Types + zod only — no parser here. Compiled with `tsc` to `dist` (or consumed as TS source via `transpilePackages` in Next and `tsx` in api — pick the simplest that works in Docker).
- **`apps/api`**: Express + TS (`tsx watch` for dev, `tsc` build), `config.ts` as a **mutable exported object** with all CONTRACT §8 defaults (tests flip `config.autoVerify`), `db.ts`, `app.ts` exporting `createApp()`, `index.ts`, `socket.ts` with `initSocket` + 3 emit stubs, `lib/errors.ts` (`HttpError`, `asyncHandler`, error middleware producing the contract error shape), `lib/geo.ts` (`toPoint`, `fromPoint`, `distanceM` haversine, `offsetKm`), `routes/health.ts`, `seed/run.ts` + `seed/data.ts` empty, vitest + supertest + mongodb-memory-server + `tests/helpers/db.ts` + one sample test.
- **`apps/web`**: `create-next-app` (App Router, TS, Tailwind, `src/`, no UI), folders `src/features`, `src/lib`, `src/components` (empty), `src/app/dev` placeholder, `output: "standalone"`, vitest.
- **Docker**: `apps/api/Dockerfile`, `apps/web/Dockerfile` (multi-stage, build context = repo root, `ARG NEXT_PUBLIC_API_URL=http://localhost:4000`, `ARG NEXT_PUBLIC_DEMO_MODE=true`), `docker-compose.yml` with `mongo:7` (healthcheck), `api` (depends_on mongo healthy), `web`. `.dockerignore`.
- **`.env.example`**: every var from CONTRACT §8 with placeholders. `.gitignore` includes `.env*` except `.env.example`.
- **CI** `.github/workflows/ci.yml`: job `ci` → `npm ci`, typecheck, tests, `docker compose build`, `docker compose up -d`, wait for `/api/health` and `:3000`, `docker compose down`.
- **README.md** (root): one-paragraph pitch, quick start, links to docs.
- **Gate:** fresh clone in a temp folder, no `.env`, `docker compose up --build` → `:3000` loads, `:4000/api/health` ok, CI green on `main`. Then tell Kushagra to start B00 and protect `main`.

## A01 — Voice engine (headless, `src/features/voice/`)
- `useSpeechRecognition({ lang })`: Web Speech API wrapper (`webkitSpeechRecognition`), interim + final transcripts, `continuous=false`, auto-restart rules, error mapping (`not-allowed`, `no-speech`, `network`, `audio-capture`), unsupported-browser detection.
- **Confidence probe first:** log what Chrome returns for `confidence` on `hi-IN` final results. Interim results usually give 0. Treat `0` / `undefined` as **unknown**, not low. The < 0.75 gate applies only to real non-zero values; otherwise rely on parser certainty (all required tokens found unambiguously).
- Mic stream via `getUserMedia({ audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true } })` → `AnalyserNode` for the waveform level + **3 s noise-without-speech detector** (RMS above threshold while no transcript arrives).
- `useSpeechSynthesis()`: pick best `hi-IN` / `en-IN` / `mr-IN` / `gu-IN` voice with fallbacks (mr/gu → hi-IN voice if missing), queue, `onend` promise, cancel on barge-in.
- Language detection: Devanagari / Gujarati script and keyword heuristics on the transcript → `hi | mr | gu | en`, Hinglish = `hi`.
- Optional Sarvam path behind a server key (not required for demo; shows "key not set").

## A02 — Parser (`src/features/parser/`, pure TS, vitest)
- `normalize(text)`: lowercase, Devanagari digits → ASCII, Hindi/Marathi/Gujarati number words (ek/do/teen/char/paanch/chhe, एक/दो/तीन…, બે/ત્રણ…), "minus/negative/नेगेटिव/निगेटिव" → `-`, "plus/positive/पॉजिटिव" → `+`, "bottle/unit/bag/यूनिट/बोतल" → units, "safed khoon/SDP/RDP/platlets/प्लेटलेट्स" → platelets, "plasma/प्लाज्मा", "whole blood/pura khoon".
- Blood group extraction with ambiguity flags ("A" vs "O" vs "AB"; missing Rh sign → ask), units 1–6 (reject out of range), component, slip id (4–6 digits, not confused with units or phone), optional phone (10 digits).
- Output: `{ fields: Partial<Fields>, missing: Field[], ambiguous: Field[], language }`.
- **60+ test utterances** covering Hinglish, pure Hindi (Devanagari), Marathi, Gujarati, Indian English, noisy partials, corrections ("nahi nahi, B positive").

## A03 — State machine (`src/features/attendant/machine.ts`)
- XState v5 (or typed reducer if bundle budget demands): `IDLE → LISTENING → CLARIFYING → CONFIRMING → DISPATCHING → CLOSED`, plus guards for low confidence, noise, two consecutive failures → `tapFallback`, "Nahi" → `CORRECTING(field)`, GPS denied → ask hospital by voice, attendant phone step **after** dispatch starts (parallel, skippable, read-back + keypad fallback, sent via endpoint 21; never blocks alerts).
- Tests for every transition.

## A04 — Dialogue copy (`src/features/attendant/copy.ts`)
All spoken + displayed strings for 5 languages, including Rh read-back, noise warning, correction question, donor accepted announcement, closed announcement.

## A05 — API + socket client (`src/lib/api.ts`, `src/lib/socket.ts`)
Typed with `@app/shared` DTOs. Mock mode (`?mock=1` or when API unreachable in dev) that simulates the whole flow with timers, so UI work never waits on backend.

## A06 — `/dev` harness
Unstyled page: mic test, transcript + parsed fields, state machine inspector, socket room subscribe + event log, buttons for every REST endpoint. Used by both devs to test the backend.

## A07 — UI from references (only after refs)
- a) Attendant `/` all 6 states + fallbacks (tap grid, correction, noise, GPS denied), Donor Demo View drawer.
- b) `/donor/[alertId]` (Haan / Abhi nahi + spoken prompt in donor's language) and `/donor/join` (single-page form + "Bol kar bhariye").
- c) `/console` sections 1–6 (lazy-loaded, never in `/` bundle).

## A08 — PWA
Serwist service worker, manifest, maskable icons, theme color, install prompt, offline shell ("Internet nahi hai" screen), per-hospital QR code generator in console (`/?h=<slug>`).

## A09 — Performance
Lighthouse mobile ≥ 95 / 100 / 100, `/` ≤ 130 KB gz JS, LCP ≤ 1.8 s, CLS < 0.05. `next build` bundle analysis, lazy-load console + drawer, `next/font` subset, no layout shift from GPS pill.

## A10 — Ship
HTTPS two-phone demo (Vercel + Render, or cloudflared), Vercel deploy with `NEXT_PUBLIC_API_URL`, demo script in README, record ≤ 3 min video, finalize deck PDF from `docs/deck/DECK.md`, fresh-clone dry run, submit by 20:00.
