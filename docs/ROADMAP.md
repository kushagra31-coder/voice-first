# ROADMAP.md — How we build the prototype (28–30 Nov 2026)

> Start: **Sat 28 Nov, 18:30 IST**. Hard deadline: **Mon 30 Nov, 23:59 IST**. Our own deadline: **submit by Mon 30 Nov, 20:00 IST** (4 h buffer).
> Principle: **nothing is cut, but things are built in order.** The core voice loop works end to end first, then the console and donor sign-up, then polish.

---

## 1. Who does what

| | **Adarsh** — lead + frontend (Claude Code) | **Kushagra** — backend (Antigravity / Gemini) |
|---|---|---|
| Owns | `apps/web`, `packages/shared`, `docs`, Docker, CI | `apps/api` |
| Hard parts | Voice engine, Hinglish parser, state machine, sockets client, PWA, all UI, integration, perf | – (backend tasks are written step-by-step with exact code shapes) |
| Also | Reviews + merges every PR; fixes backend if it breaks; final deck + video | Pitch deck first draft, Render + Atlas deploy |
| Task files | `docs/tasks/frontend/FRONTEND_TASKS.md` | `docs/tasks/backend/B00 … B12` (one file per task) |

Why this split: the backend is mostly well-defined CRUD + one geo query + timers, which a mid-level model can do reliably when the spec is exact. Everything ambiguous (speech, Indian-language parsing, UX, realtime client, performance) stays with Adarsh + Claude.

---

## 2. Timeline

### Phase 0 — Setup (Sat 28, 18:30 → 22:00)
| Who | Task | Done when |
|---|---|---|
| Adarsh | **A00 / S0 scaffold**: npm workspaces, Next.js + Express skeletons, `packages/shared` (enums, zod, DTO types, `maskPhone`), Dockerfiles, `docker-compose.yml`, `.env.example`, CI, health route, socket server stub, empty seed runner, README | Fresh clone → `docker compose up` with **no `.env`** → web on :3000, `GET :4000/api/health` = ok. Pushed to `main`. |
| Kushagra | Accept invite, install Node 22+, Docker Desktop, Antigravity; read `AGENTS.md`, `docs/CONTRACT.md` | – |
| Kushagra | After S0 is on `main`: **turn on branch protection** for `main` (Settings → Branches → require PR + CI). Then **B00 environment check** | B00 PR merged |

### Phase 1 — Foundations (Sat 22:00 → Sun 10:00)
| Kushagra | Adarsh |
|---|---|
| **B01** Models + indexes | **A01** Voice engine (STT/TTS wrappers, mic stream + analyser, silence/noise timer, confidence probe) |
| **B02** Seed data + `/api/demo/reset` | **A02** Parser + 60+ test utterances |
| **B03** Hospitals routes | **A03** State machine (6 states) with tests |
| **B04** Donors routes (list + join) | **A05** API + socket client with **mock mode** (works before backend is ready) |

🚩 **Sun 29, 10:00 — UI references deadline.** Adarsh drops all design references into `docs/design/`. UI work starts only after this.

### Phase 2 — Core loop (Sun 10:00 → Sun 20:00)
| Kushagra | Adarsh |
|---|---|
| **B05** Matching service (geoNear + funnel) | **A04** Dialogue copy in hi / Hinglish / mr / gu / en |
| **B06** Requests create/get/list/verify/reject | **A07a** Design tokens + attendant screens (from references) |
| **B07** Dispatch: alerts, simulated WhatsApp, call fallback, respond, auto-close | **A06** `/dev` harness → end-to-end test against real API |
| **B08** Socket.io rooms + emits | Switch web from mock mode to real API |

🚩 **Sun 29, 20:00 — Milestone M1: core loop works in Docker.** Attendant speaks → confirms → donors alerted → Donor Demo View accepts → attendant updates live → auto-close.

### Phase 3 — Everything else (Sun 20:00 → Mon 09:00)
| Kushagra | Adarsh |
|---|---|
| **B09** Console endpoints (progress, close, cancel, stats, activity) | **A07b** Donor alert page + donor join form (with "Bol kar bhariye") |
| **B10** `/api/config` + integration status + backend README + `.env.example` check | **A07c** Console (from references) |
| **B11** Live deploy: MongoDB Atlas + Render (with Adarsh) | **A08** PWA: Serwist, manifest, icons, install prompt, offline shell, hospital QR codes |
| **B12** Pitch deck first draft (`docs/deck/DECK.md`) | Fallbacks polish: noise warning, "Nahi" correction, tap grid, GPS-denied path |

🚩 **Mon 30, 09:00 — Milestone M2: all features present.**

### Phase 4 — Freeze, ship, record (Mon 30)
| Time | What | Who |
|---|---|---|
| 09:00–12:00 | Bug bash on two real phones over **HTTPS** (live link or cloudflared tunnel). Fix list. | Both |
| **12:00** | 🧊 **Feature freeze.** Only bug fixes after this. | – |
| 12:00–14:00 | **A09** Performance pass (Lighthouse ≥ 95, bundle budget) | Adarsh |
| 12:00–15:00 | Deck: Kushagra's draft → Adarsh final → export PDF (text-only, ≤ 30 pages) | Both |
| 15:00–17:30 | Record demo video (≤ 3 min) on two phones + laptop, edit, upload to YouTube (unlisted) | Adarsh |
| 18:00 | **Dry run**: fresh clone in a new folder, delete any `.env`, `docker compose up --build`, main screen loads, health ok | Kushagra |
| 19:00 | Fill submission draft (repo, video, deck, live link). Re-check repo is public, video ≤ 3:00 and unlisted/public. | Adarsh |
| **20:00** | ✅ **Submit.** Watch email for ~5 min in case it bounces back to draft. | Adarsh |

### Daily sync (15 min, call or chat)
Sat 23:00 · Sun 10:00 · Sun 15:00 · Sun 20:00 · Mon 09:00 · Mon 13:00
Each sync: what's merged, what's blocked, what's next. Blockers on backend → Adarsh fixes directly.

---

## 3. Dependencies between tasks

```
S0 ─┬─> B00 ─> B01 ─> B02 ─┬─> B03
    │                      ├─> B04
    │                      └─> B05 ─> B06 ─> B07 ─> B08 ─> B09 ─> B10 ─> B11
    │
    └─> A01, A02, A03, A05 (mock) ──(refs 10:00)──> A07a ─> M1 integration ─> A07b, A07c, A08 ─> A09
```
Frontend never waits for backend: `A05` mock mode returns contract-shaped fake data until B06–B08 are merged.

---

## 3a. Merging: continuous, plus integration checkpoints

**We never merge at the end.** Every task is its own short-lived branch and is merged into `main` as soon as its PR is green and reviewed (usually within 1–3 hours of starting it). Both people pull `main` before starting each task. So `main` always has everyone's latest work.

**Why conflicts stay rare:** each person owns different folders (`apps/api` = Kushagra; `apps/web`, `packages/shared`, Docker, CI, docs = Adarsh). Git only conflicts when two branches change the same lines of the same file.

| Shared hotspot | Rule |
|---|---|
| `package-lock.json` | Changes only when someone adds a dependency. If it conflicts: take `main`'s version, then run `npm install` and commit the regenerated lockfile. Never hand-edit it. |
| `packages/shared`, `docs/CONTRACT.md` | Only Adarsh edits. Kushagra asks in chat / PR description. Adarsh merges contract changes quickly and announces "pull main". |
| `apps/api/src/app.ts` | Only one line per router; only Kushagra edits. |
| Root `package.json`, `.env.example`, Docker, CI | Only Adarsh edits. |

**Before opening a PR:** `git fetch && git merge origin/main` (or rebase), re-run checks, then push.

### Integration checkpoints (both stop, sync, and test `main` together)

At each checkpoint: both PRs listed are merged, both pull `main`, run `docker compose up --build`, and do the check together (15 min call). Nothing moves to the next phase until the check passes.

| # | When (IST) | Must be merged | Joint check on `main` |
|---|---|---|---|
| **C0** | Sat 22:00 | S0 | ✅ Done — fresh clone, no `.env`, stack up, CI green |
| **C1** | Sun 02:00 | B01, B02, B03 · A02 | `/api/hospitals` returns 5; `/dev` page runs the parser on typed text |
| **C2** | Sun 10:00 | B04, B05 · A01, A03, A05 | `/dev`: speak → parsed fields → state machine reaches CONFIRMING (mock API). `curl` donors list O− at MY Hospital = 5 |
| **C3** | Sun 15:00 | B06, B07 · A04, A06 | `/dev` against the **real API**: create request → 3 alerts → accept via `/api/alerts/:id/respond` → request fulfilled |
| **C4 = M1** | Sun 20:00 | B08 · A07a | Real UI: speak on `/` → donors alerted → Donor Demo View accepts → live update + chime → auto-close |
| **C5** | Sun 23:59 | B09, B10 · A07b | Donor page + join form + console endpoints work end to end |
| **C6 = M2** | Mon 09:00 | B11 · A07c, A08 | Everything on live HTTPS link, two phones |
| **C7** | Mon 12:00 | – | Feature freeze, bug bash complete |

If a task for a checkpoint is late, the checkpoint still happens with whatever is merged; the late task gets merged **before** anything new is started.

---

## 4. Two-phone demo needs HTTPS (do not forget)

Mic and GPS only work on `localhost` or HTTPS. A phone opening `http://192.168.x.x:3000` will be **blocked**.
- **Plan A:** live link — web on Vercel, api on Render, db on Atlas (B11). Phones open the HTTPS Vercel URL.
- **Plan B:** `cloudflared tunnel --url http://localhost:3000` and another for `:4000`; rebuild web with `NEXT_PUBLIC_API_URL=<api tunnel URL>` and add the web tunnel URL to `CORS_ORIGIN`.
- The donor page uses buttons, so it works without mic permissions, but it still needs the API reachable.

---

## 5. Demo determinism

Seed data (B02) is designed so the demo is the same every time at **MY Hospital**, request **2 units O−**:
- 5 O− donors in the city → 4 within 5 km → 3 eligible → 3 alerted → 2 accept → request auto-closes → 3rd donor gets "requirement fulfilled".
- `POST /api/demo/reset` restores this state before each take.
- Hospital is set by the QR link (`/?h=my-hospital`); demo mode bypasses the 500 m GPS check and shows a "Demo: location simulated" badge.

---

## 6. Open questions (need Adarsh's decision)

1. ~~Attendant phone number~~ **Decided:** no login, no OTP for attendants. After "Haan", while donors are already being alerted, the app asks by voice: *"Donor aapko call kar sakein, iske liye apna mobile number boliye."* Read-back + numeric keypad fallback, skippable. Sent via `POST /api/requests/:id/attendant-phone`. If skipped, donors get the blood bank's number. Deck: production adds silent background verification (WhatsApp OTP / flash call) that never blocks dispatch; staff get a real login.
2. **Product name** for the PWA, deck and video.
3. **Live link domain:** default Vercel/Render subdomains are fine unless we want a custom one.

---

## 7. Definition of done (submission)

- [ ] Repo public, `main` green, `docker compose up` works on a fresh clone with no `.env`
- [ ] `.env.example` lists every variable with placeholders
- [ ] README: what it is, how to run, demo script, env vars, architecture
- [ ] Core loop + console + donor join + donor alert page + fallbacks all working
- [ ] Lighthouse mobile ≥ 95 on `/`
- [ ] YouTube video ≤ 3:00, public/unlisted, shows live voice interaction
- [ ] Deck PDF ≤ 30 pages, ≤ 10 MB, text covers problem, users, market, dependencies + cost/risk, GTM
- [ ] Live link working (bonus)
- [ ] Submitted by 20:00 IST, 30 Nov
