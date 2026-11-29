# Blood Dispatch API (`apps/api`)

Express 5 + Socket.io + Mongoose backend for the voice-first blood donor dispatch prototype.
An attendant's spoken request becomes a `BloodRequest`; the API matches eligible donors
(exact blood group, within 5 km, ≥ 90 days since last donation), alerts them over
simulated WhatsApp with a voice-call fallback, and streams every change to the
attendant screen and the blood-bank console over Socket.io. The contract is
`docs/CONTRACT.md`; the TypeScript types live in `packages/shared`.

## Run

```bash
# Whole stack (web :3000, api :4000, mongo :27017) — works with NO .env file:
docker compose up --build

# Local dev (needs MongoDB on localhost:27017, e.g. `docker compose up -d mongo`):
npm install
npm run dev -w apps/api        # http://localhost:4000

npm test -w apps/api           # vitest + in-memory MongoDB
npm run typecheck -w apps/api
```

## Environment variables

Every variable has a safe default in `src/config.ts`; `.env` is optional. A feature
whose key is missing reports `"key not set"` on `GET /api/config` and falls back to
simulation — it never crashes.

| Var | Default | Meaning |
|---|---|---|
| `PORT` | `4000` | API port |
| `MONGO_URL` | `mongodb://localhost:27017/blood` (compose sets `mongodb://mongo:27017/blood`) | MongoDB connection |
| `CORS_ORIGIN` | `http://localhost:3000` | Allowed origins, comma-separated |
| `PUBLIC_WEB_URL` | `http://localhost:3000` | Builds donor alert links `/donor/<alertId>` |
| `AUTO_VERIFY` | `true` | Skip the manual slip check — verify + dispatch on create |
| `DEMO_AUTO_ACCEPT` | `false` | Donors auto-accept 8–20 s after dispatch |
| `CALL_FALLBACK_SECONDS` | `45` | Delay before the simulated voice call to unanswered alerts |
| `SEED_ON_START` | `true` | Seed the demo data when the DB is empty |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | empty | Optional real WhatsApp (prototype always simulates) |
| `EXOTEL_SID`, `EXOTEL_TOKEN`, `EXOTEL_CALLER_ID` | empty | Optional real voice calls (prototype always simulates) |
| `SARVAM_API_KEY` | empty | Optional cloud STT/TTS upgrade |

## Endpoints

| # | Method & path | What |
|---|---|---|
| 1 | `GET /api/health` | Liveness + DB state |
| 2 | `GET /api/config` | Demo flags + integration status (`live` / `key not set`) |
| 3 | `GET /api/hospitals` | All hospitals |
| 4 | `GET /api/hospitals/nearest?lat=&lng=` | Hospital within 500 m, else nulls |
| 5 | `GET /api/hospitals/:slug` | One hospital |
| 6 | `GET /api/hospitals/:slug/stats` | Console stats |
| 7 | `POST /api/requests` | Create a request (auto-verifies + dispatches by default) |
| 8 | `GET /api/requests?hospitalSlug=` | Requests for a hospital, newest first |
| 9 | `GET /api/requests/:id` | One request with its alerts |
| 10 | `POST /api/requests/:id/verify` | Slip verified → start dispatch |
| 11 | `POST /api/requests/:id/reject` | Slip check failed |
| 12 | `POST /api/requests/:id/cancel` | Cancel an open request |
| 13 | `POST /api/requests/:id/close` | Staff closes an alerting/fulfilled request |
| 14 | `POST /api/alerts/:id/progress` | Donor `arrived` / `donated` |
| 15 | `GET /api/alerts/:id` | Donor alert page data |
| 16 | `POST /api/alerts/:id/respond` | Donor responds `yes` / `no` |
| 17 | `GET /api/donors?hospitalSlug=&bloodGroup=` | Donor list (masked phones) |
| 18 | `POST /api/donors` | Join as a donor |
| 19 | `GET /api/activity?hospitalSlug=&requestId=&limit=` | Console activity log, newest first |
| 20 | `POST /api/demo/reset` | Drop all data and re-seed |
| 21 | `POST /api/requests/:id/attendant-phone` | Attendant's phone, collected after confirmation |

Errors always look like `{ "error": { "code": "...", "message": "..." } }` — see CONTRACT §0.

## Socket.io events

Clients join rooms with `subscribe` / `unsubscribe` (`{ "room": "request:<id>" | "hospital:<slug>" | "alert:<id>" }`).

| Event | Payload | Rooms |
|---|---|---|
| `request:updated` | full `RequestDTO` | `request:<id>`, `hospital:<slug>` |
| `alert:updated` | full `DonorAlertDTO` | `alert:<id>` |
| `activity:new` | `ActivityDTO` | `hospital:<slug>`, `request:<id>` |

Emits happen after the DB write; clients replace state with the full snapshot.

## Demo reset + the seed story

`POST /api/demo/reset` wipes the database and re-seeds 5 Indore hospitals and 15 donors.
The scripted demo: at **MY Hospital**, an **O−** request always produces the funnel
**5 in city → 4 within 5 km → 3 eligible → 3 alerted** (Sneha Jain is 8.5 km away;
Neha Joshi donated 40 days ago). Accept any 2 of the 3 alerts and the request is
`fulfilled`; mark both `donated` and it completes.
