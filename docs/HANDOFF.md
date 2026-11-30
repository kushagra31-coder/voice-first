# Session handoff: Haan (team TriVox)

_Last updated: Tue 1 Dec 2026, just after midnight IST. Read this first, top to bottom._
_Round 2 was **submitted on 30 Nov 2026** (live link, repo, deck PDF, YouTube video). Shortlist is announced 2 Dec; Round 3 finale (build + demo in person) is 13 Dec._

## 0. Team and lanes

| Person | Owns |
|---|---|
| **Adarsh** (Claude Code) | Lead, all UI in `apps/web`, state machine, deploy, docs, reviews and merges every PR |
| **Kushagra** (Antigravity) | `apps/api/**` plus the voice engine: `apps/web/src/features/voice/**`, `features/parser/**`, voice parts of `useAttendant.ts` |
| **Mitushi** | Research (market, regulation, pricing) |

AGENTS.md rules still apply. Merging to `main` is blocked for Claude by the auto-mode classifier: Adarsh merges (`! gh pr merge <n> -R kushagra31-coder/voice-first --squash --delete-branch`) unless a permission rule is added.

## 1. State in one look (main = `5a9226c`, PR #13)

| Area | Status |
|---|---|
| Attendant app `/`: Home → Idle → Listening → Clarifying → Confirming → Dispatching → Closed | ✅ built, merged, live |
| Orb reacts to the assistant's speech (synthetic envelope from utterance events) | ✅ |
| Voice "cloud" (canvas capsules) in the bottom Stop pill | ✅ |
| Hindi/Gujarati questions in Mukta (Instrument Serif has no Indic glyphs) | ✅ |
| Confirm screen: blood-group ticket on top, red dotted-underlined words, per-field pickers (tiles / wheel / slip cells), Done/Cancel, mic held while a picker is open | ✅ |
| Donor details unlock: counts only until attendant verifies mobile + OTP (OTP simulated, auto-fills "4821"), lock persists into Closed | ✅ |
| After dispatch the voice says "Tap Get details" (no auto-listen for a phone number) | ✅ |
| Blood bank console `/console` (live list, verify slip, detail panel, "Simulate request" in mock) | ✅ built, live; not designed from a mockup |
| Story page `/story` (GSAP ScrollTrigger + Motion, `?autoplay=1` auto-scrolls ~55 s for recording) | ✅ live; only quick checks done |
| Donor join `/donor/join` | ✅ (from before) |
| Donor alert page `/donor/[alertId]` | ⏳ not built |
| PWA (A08), performance budget (A09) | ⏳ not done |
| Tests | 409 web tests (`npm test -w apps/web`), tsc clean; 55 API tests (CI) |
| `docker compose up --build` with **no `.env`** | ✅ verified 1 Dec: web/api/mongo up; `/`, `/console`, `/story`, `/api/hospitals`, `/api/config` → 200 |

## 2. Submission artefacts

- **Live (same URL for every future deploy):** https://haan.adarzhpawar.workers.dev (`/?h=my-hospital`, `/console?h=my-hospital`, `/story?autoplay=1`). Mock API baked in.
- **Repo:** https://github.com/kushagra31-coder/voice-first
- **Deck:** `docs/deck/Haan-TriVox-Pitch-Deck.pdf` (20 pages, 0.43 MB, real text). Source text: `docs/deck/deck-content.md`. Build script and template live in the old session scratchpad (not in the repo); rebuilding needs a new export (HTML → Chrome print-to-pdf).
- **Video:** 2:25, deck pages + app screenshots + ElevenLabs voiceover ("Lauren"), made with ffmpeg. Copy at `C:\Users\adarz\Downloads\Haan-TriVox-Demo.mp4`. It is a narrated walkthrough, not a live screen recording.
- **Business model (as pitched):** free for families and donors; blood banks pay (Starter ₹4,999/mo, Pro ₹12,999/mo), messaging credits at margin, CSR for government hospitals, SBTC licensing later, blood-drive SaaS. About ₹2.4–5.9 cost per request, about 58–64% gross margin. Never charge patients, sell data or show ads.

## 3. Do this first next session

1. `git checkout main && git pull && npm install`
2. `npm run build -w apps/web` once (regenerates `.next/types`, otherwise tsc complains about `LayoutProps`).
3. `gh pr list -R kushagra31-coder/voice-first` and check Kushagra's branches (section 5).
4. Real-device test (never done): the live link on an Android phone in Chrome, with the mic. Speak, read-back, "Haan", Get details → OTP → donor list → closed. Note anything misheard (`[stt]` lines in the console).
5. End-to-end against the REAL API (never done): `docker compose up --build`, open http://localhost:3000/?h=my-hospital **without** `?mock=1`, run the full flow, and check `/console` updates live from the API's socket events.

## 4. Deploy (Cloudflare Worker `haan`, frontend + mock API)

From the repo root in PowerShell:
```powershell
$env:NEXT_EXPORT="1"; $env:NEXT_PUBLIC_MOCK="true"; npm.cmd run build -w apps/web
cd apps/web; wrangler deploy
```
- `wrangler.jsonc` uses `"html_handling": "drop-trailing-slash"`. Without it `/console` returns 404, because the export has both `console.html` and a `console/` folder.
- The export build and `npm run dev` share `.next`: stop the dev server (port 3000) before an export build.
- When the real API is hosted (B11), build with `NEXT_PUBLIC_API_URL=https://<api-host>` and without `NEXT_PUBLIC_MOCK`.

## 5. Open branches and owed work

| Branch | What | Action |
|---|---|---|
| `feat/polish-api-voice` (Kushagra, no PR) | atomic verify (double-dispatch fix), demoMode config, `/api/demo/reset` guard, STT/TTS and parser polish | Ask Kushagra to rebase on main and open a PR. Expect conflicts in `features/voice/speech-synthesis.ts` (we added `onLevel` + envelope) and possibly `useAttendant.ts` |
| `feat/B12-deck` (Kushagra) | old deck draft | Superseded by `docs/deck/` (deck rewritten from scratch). Can be deleted |
| `feat/A11-story` | already contained in #13 | Delete the remote branch |

Backend leftovers (Kushagra): B11 live API deploy (Render + Atlas), the items in his polish branch, and confirm `POST /api/requests/:id/attendant-phone` accepts a closed request (the app now calls it when OTP is verified on the Closed screen).

## 6. Known issues and gaps

- **Dev-only stall:** in `npm run dev`, after "Haan" the request sometimes never goes out ("Alerting donors…" forever; suspected React Strict Mode double-mount of the XState actor). Production export and Docker are fine. Test dispatch work on an export build.
- **Mock timings** (`lib/get-api.ts`): first donor accepts at 10 s, then one every 12 s, so a 2-unit request closes at about 22 s. `createMockApi` defaults (8 s / 4 s) are unchanged for tests.
- **Mock data is per tab:** a request made in the attendant tab does not show in the console tab (that's why the console has "Simulate request"). With the real API they share data.
- **Console "Live" dot** reflects the 5 s poll succeeding, not the socket state.
- **`<p>` inside headings:** `Reveal`/`BlurText` renders a `<p>`, which ends up inside `<h1>` (ClosedTop) and `<h2>` (ClarifyingCard). Invalid HTML, but no React warning. Fix by giving BlurText an `as` prop.
- **Picker Done with an invalid slip** (< 4 digits) silently restores the old value; consider disabling Done instead.
- **Deck screenshots** were shot before the plural fix (one says "1 donors confirmed"), and there's no OTP screenshot in the deck.
- **Perf budget:** `/` first-load JS was ~236 KB gz against the 130 KB budget, and blur transitions break "transform/opacity only". GSAP/Motion load only on `/story`.
- **Unused TODOs:** secondary controls (settings, change location) in `AttendantApp.tsx`; hospital comes from `?h=` or the first hospital (no GPS prompt).

## 7. Round 3 (finale, 13 Dec) priorities, suggested

1. Real-phone voice testing in Hindi/Hinglish noise, plus parser fixes (Kushagra).
2. Real API deployed (B11) and the live link switched from mock to real, so attendant, console and donor share data.
3. Donor alert page `/donor/[alertId]` (the donor's side of "Haan" on WhatsApp), designed first (UI gate, AGENTS.md §4).
4. A real screen-recorded demo (phone + console side by side).
5. PWA install + performance pass.

## 8. Design decisions (do not re-litigate)

- Palette: `--paper #F2F1EF`, `--ink #141414`, `--charcoal #232323`, `--card #2E2E2E`, `--red #E5402B`. Flat surfaces. Fonts: Instrument Serif (titles, big numbers) + Mukta (UI, Devanagari). Max 2 families.
- Everything appears with a blur-in; text changes in place (Reveal/BlurText); the grey card never disappears, its content crossfades (`CardSwap`).
- Grey card on Listening/Clarifying shows only the question being spoken.
- Language picker: bottom HI/MR/GU/EN button → wheel in the grey card, Done in the centre pill.
- Confirm: big ticket on top, sentence with red dotted words, pickers in the grey card, Done in the centre pill.
- Donor identities are hidden until the attendant verifies with OTP; dispatch is never delayed by it.
- Logic in `features/` and `lib/`, visuals in `components/`. Use `:where()` for resets.

## 9. Working agreements

- One task = one branch = one PR; squash-merge; commit trailers after a blank line.
- **Never symlink node_modules into a git worktree** (it once deleted 87 repo files).
- Subagent workflow used this session: lead writes a tight brief, a subagent builds, the lead reviews the diff and re-runs `npm test -w apps/web` and `npx tsc --noEmit -p apps/web` before committing. Subagents never commit; the lead does.
- Headless screenshots: drive the XState machine by temporarily exposing `send` on `window` (revert before commit), Chrome flags `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream`, and shoot a production export (dev badges and the dev stall ruin dev-server shots).
