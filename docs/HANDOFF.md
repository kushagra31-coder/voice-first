# Session handoff — Adarsh (frontend/lead)

_Last updated: Sun 29 Nov 2026, late evening · `main` @ `d8b8e97` · next session starts here._
_Deadline: Mon 30 Nov 11:59 PM IST. Internal submit target: **20:00 Mon 30 Nov**._

## 1. State in one look

| Area | Status |
|---|---|
| Product name | **Haan** (decided). Logo = six-bar rounded mark (option B). Wordmark = plain serif text "Haan". |
| Voice engine, parser, state machine, copy, API/socket clients, mock | ✅ merged, 332 web tests |
| Backend B01–B10 (Kushagra) | ✅ merged (PR #5), incl. my fix: donor already helping another request gets 409 on a second "yes". 55 API tests, CI green |
| Attendant UI: Boot loader → Home → Idle → Listening | ✅ merged (PR #6) |
| Attendant UI: Clarifying, Confirming, Dispatching, Closed | ⏳ **not built** (designs exist in `docs/design/attendant.html`) |
| Donor alert page, donor join, blood bank console UI | ⏳ not designed, not built |
| README (product page for judges) | ✅ merged (PR #7); status table must be updated as screens land |
| PWA (A08), performance (A09), deploy + video + deck (A10) | ⏳ not started |
| Open PRs | none |

## 2. Do this first next session

1. `git checkout main && git pull && npm install && npm run build -w apps/web` (the build regenerates `.next/types`; without it `tsc` says `LayoutProps` not found).
2. `gh pr list -R kushagra31-coder/voice-first` and check on Kushagra (see section 5).
3. Restart the dev server (`npm run dev:web`, then http://localhost:3000/?mock=1&h=my-hospital). The old one died when files were deleted.

## 3. Next steps, in order

1. **Clarifying + Confirming screens** in the real app (A07a-2). Design source: `docs/design/attendant.html` (question in grey box with dropdown; confirming = hospital in white card, editable sentence with light pill selects, taller grey / shorter white, small font). Branch `feat/A07a2-clarify-confirm`. Wire to `useAttendant` (`snapshot`, `send`). Today other states only show `lastSpoken` with a `TODO(A07a-2)`.
2. **Dispatching + Closed screens** (live donors list, 1 of 2 confirmed, close).
3. **C3 live test**: `/` against the real API (no `?mock=1`, `docker compose up --build`): create request → 3 alerts → accept ×2 → `fulfilled`. Fix contract mismatches on whichever side is wrong.
4. **Donor alert page `/donor/[alertId]`, `/donor/join`, `/console`**: mockups first (UI gate, AGENTS.md §4), then build.
5. **A08 PWA**, **A09 performance** (first-load JS is ~236 KB gz vs 130 KB budget; BlurText/motion is lazy already; find the rest), **A10 ship**: HTTPS live link (Vercel + Render + Atlas, with Kushagra, B11), ≤3 min demo video, text-only deck PDF ≤30 pages / 10 MB, submit.
6. Small: GPS-after-"Find blood" TODO (`useAttendant.ts`, hospital is currently a placeholder = `?h=` slug or first hospital); "Change location" is a no-op; update `docs/design/README.md`; font choice still open (`docs/design/font-options.html`; current Instrument Serif + Mukta, recommended Gloock + Noto Sans Devanagari).

## 4. What is not verified (be honest in the demo)

- No real-browser voice test of the new UI (mic, transcript reveal, orb reacting to mic level). Do this on a phone over HTTPS or Chrome localhost.
- Nobody has run `docker compose up` from a clean clone with no `.env` (a hard submission rule).
- Backend never run against a real MongoDB outside CI's test DB.
- API tests need a ~500 MB MongoDB binary download on first local run; prefer CI.
- Minor backend items left open: two simultaneous verify calls could double-dispatch; `/api/demo/reset` unguarded; `/api/config` hardcodes demoMode.

## 5. Waiting on Kushagra (repo owner; Adarsh has WRITE only)

- Set repo **description + topics** (needs admin; I got a 404). Text is in the chat history / below.
- **B12** deck draft (text), due Mon 30 Nov 12:00, branch `feat/B12-deck`.
- Clean-clone `docker compose up` check, then **B11** live deploy together with Adarsh (Atlas + Render; Adarsh does Vercel).

Repo description: `Haan: voice-first emergency blood dispatch for India. Speak a request in Hindi, Hinglish, Marathi, Gujarati or English; matching donors within 5 km are alerted and the request closes itself.`
Topics: voice-first, healthcare, blood-donation, emergency-response, hackathon, india, hindi, multilingual, speech-recognition, web-speech-api, nextjs, typescript, socket-io, mongodb, docker, pwa

## 6. Design decisions (do not re-litigate)

- Palette: `--paper #F2F1EF`, `--ink #141414`, `--charcoal #232323`, `--card #2E2E2E`, `--red #E5402B`. Flat surfaces. Animate only transform/opacity.
- Home: full white, mark centred, "Find blood" pill exactly where "Tap to speak" sits on Idle. Idle: static mark in white card + grey card (city small, hospital big, "Change location" link). Orb appears **only** when Haan speaks / listening. Listening: orb only + transcript card.
- Text reveals in place with React Bits BlurText (lazy), replays when text changes.
- Code: logic in `features/`/`lib/`, visuals in `components/attendant|ui`. Use `:where()` for resets (`.phone button` once overrode component classes).

## 7. Working agreements

- AGENTS.md rules apply. One task = one branch = one PR; Adarsh merges. Commit trailers after a blank line.
- agy worker (hydrogen model) built A07a from a spec (`docs/tasks/frontend/A07A_UI_SPEC.md`) under an orchestrator/watcher; headless mode can't prompt for permissions, so forbid shell commands except the acceptance checks, then verify with tsc/vitest/build and CDP screenshots myself.
- **Never symlink node_modules into a git worktree** (it once deleted 87 repo files; see memory). Use CI for API tests.
- Merge at every checkpoint; never batch to the end.
