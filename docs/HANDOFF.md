# Session handoff — Haan (Adarsh frontend/lead · Kushagra backend + voice engine)

_Last updated: Mon 30 Nov 2026, evening · read this first, top to bottom._
_Branch with the newest work: `feat/A07b-dispatch-closed-screens` (pushed, NOT merged yet; merge it first, see section 3)._
_Deadline: Mon 30 Nov 11:59 PM IST. Internal submit target: **20:00 Mon 30 Nov**._

## 0. Who does what from now (changed today by Adarsh)

| Person | Owns | Notes |
|---|---|---|
| **Kushagra** | `apps/api/**` (backend) **and the voice engine**: `apps/web/src/features/voice/**`, the parser `apps/web/src/features/parser/**`, and the voice parts of `apps/web/src/features/attendant/useAttendant.ts` | Adarsh explicitly widened the lane (AGENTS.md rule 1) for these folders only. Everything else in `apps/web` (components, CSS, machine, pages) stays Adarsh's. |
| **Adarsh** (Claude Code) | all UI screens, state machine, PWA, perf, deploy | continues with Dispatching/Closed, donor + console pages |

Rules that still apply to Kushagra inside the voice folders: do not edit existing tests to make them pass (add new tests; if an old test must change, say so in the PR description); contract is law; one task = one branch = one PR.

## 1. State in one look

| Area | Status |
|---|---|
| Voice engine, parser, state machine, copy, API/socket clients, mock | ✅ merged. **337 web tests** (`npm test -w apps/web`) |
| Backend B01–B10 | ✅ merged (PR #5). 55 API tests |
| Attendant UI: Boot → Home → Idle → **Listening** → **Confirming** | ✅ built (this PR) |
| Attendant UI: **Clarifying, Dispatching, Closed** | ✅ built on `feat/A07b-dispatch-closed-screens` (built by the agy worker, reviewed + fixed by Adarsh's Claude). 365 web tests, `tsc` clean |
| Donor join `/donor/join` | ✅ merged + live (mock API, not linked from home) |
| Donor alert page `/donor/[alertId]`, blood-bank console `/console` | ⏳ not designed, not built |
| PWA (A08), performance (A09), final deploy + video + deck (A10) | ⏳ not started |
| Cloudflare (frontend, mock API) | ✅ live: https://haan.adarzhpawar.workers.dev (section 6) |

## 2. What was done in this session (so nobody redoes it)

**Screens (apps/web/src/components/attendant/)**
- Home → Idle: one persistent red pill whose label blur-changes ("Find blood" → "Tap to speak"). Everything that comes in uses a blur-in (filter+opacity, not slides).
- Idle → Listening: the black static mark turns into the red live orb (same pose, 120° spin, colour change). Orb follows mic level. Bottom red pill shows a **live waveform** (`Waveform.tsx`), no "Stop" text. Back arrow = stop and go to Idle. Keyboard icon = type the request instead (pauses the mic).
- **Language picker**: only the bottom "HI/MR/GU/EN" button. It swaps the grey card (`CardSwap.tsx`, blur crossfade, one card two layers) to a centred React Bits OptionWheel (`ui/OptionWheel.tsx`, adapted: `side="center"`). The centre pill turns into **Done**; language applies on Done (`SET_LANGUAGE` event; re-asks the current question in the new language). Not persisted across reloads.
- **Confirming** (`ConfirmCard.tsx`): small white hospital card on top, grey card with the sentence "Alert donors for [2] units of [O negative] [platelets], slip [4821]". Every highlighted word is editable (`SET_FIELDS` event → merged → read back again). Bottom: Yes / No.
- Listening and the not-yet-built screens share one React tree so the orb/top bar/dock never remount.

**Voice engine fixes (this is what Kushagra picks up next)**
- Root cause of "it keeps asking things I already said": Chrome ended the recording at the first pause. `listenOnce` is now `continuous = true` with our own end-of-turn timer: 700 ms after the last word if the answer is already complete (`isComplete` callback from `useAttendant`), 1900 ms if something is still missing, 12 s hard cap. Text is rebuilt from all results each time; segments are joined with a space (Chrome sometimes drops it for hi/gu).
- Confidence gate: a sentence that gives all four fields at confidence ≥ 0.5 is accepted (Confirm screen catches mistakes); below 0.5 or incomplete is still re-asked (`isRejectedLowConfidence` in `helpers.ts`).
- Parser: a bare "blood / khoon / खून / bottle / बोतल" with a clear blood group and no platelets/plasma word means whole blood (`inferWholeBlood`). "blood group" does not count.
- `useAttendant`: session token so a late callback of an old mic session can no longer kill the new session's mic; silence/`no-speech` now re-asks instead of going dead; `submitText` for typed answers; in dev every `push()` is also `console.debug`.

**Added after that (branch `feat/A07b-dispatch-closed-screens`)**
- **Question-only grey box (Adarsh's decision):** on Listening and Clarifying the grey card shows ONLY the sentence the assistant is speaking (`lastSpoken` from `useAttendant`, so screen and voice always match, in the chosen language), centred, large serif (`ClarifyingCard.tsx`, `.clr-q`). No "Transcript/LIVE" header, no live words, no tap-option buttons, no summary chips. `TranscriptCard.tsx` was deleted. The typing (keyboard) mode shows the input under the question. `ClarifyingCard` still has an optional `showOptions` prop with tap buttons (blood group, units, component, slip), currently unused: nothing is shown when the mic is blocked except the keyboard button. Decide whether to bring a fallback back.
- **Dispatching** (`DispatchTop.tsx`, `DispatchCard.tsx`, `PhoneShareCard.tsx`): 5 km radar with donor dots, "1 of 2 confirmed", live donor list with status chips (Alerted/Called/Coming/Arrived/Donated/Declined/Not needed), share-phone card via CardSwap, "Call blood bank" pill. **Closed** (`ClosedTop.tsx`, `ClosedCard.tsx`): green check, "2 donors on the way", elapsed time, donors with Call links, "New request" resets to idle. Pure helpers are in `features/attendant/viewModel.ts` (+11 tests).
- Mock API now uses `autoAccept: true` in `lib/get-api.ts` so `?mock=1` (and the Cloudflare demo) simulate donors accepting (~8 s, then every 4 s) and the request closes by itself.

## 3. Do this first next session

0. Open the PR for `feat/A07b-dispatch-closed-screens`, check CI, squash-merge, then redeploy Cloudflare (section 6). Before that: look at all new screens once with your own eyes at phone width (`?mock=1&h=my-hospital`); Adarsh said the first version was "quite good" and wants to tweak further.
1. `git checkout main && git pull && npm install`
2. `npm run build -w apps/web` (regenerates `.next/types`; without it `tsc` says `LayoutProps` not found).
3. `gh pr list -R kushagra31-coder/voice-first`
4. `npm run dev:web` → http://localhost:3000/?mock=1&h=my-hospital (Chrome, mic allowed).
   - **Gotcha:** Next dev (Turbopack on Windows) sometimes serves a stale `globals.css` after edits (new rules missing, e.g. a component collapses to 0 height). Kill the server (port 3000), restart, hard-reload.

## 4. Kushagra: voice engine tasks (suggested order)

1. **Test on a real Android phone over HTTPS** (Chrome). Continuous mode behaves differently from desktop. Check: sentence with pauses is captured whole; "O negative 2 unit platelets slip 4821" in one go goes straight to Confirm; silence re-asks once, not forever. If continuous mode misbehaves on Android, fallback: keep `continuous = false` and, when the text is incomplete, restart listening silently for a short grace window and append before sending `TRANSCRIPT`.
2. Collect the `[stt] final … [alts: …]` console lines from real tests, add the failing spellings to `parser/fuzzy.test.ts`/`parser.test.ts` (append, do not rewrite), fix the parser.
3. Marathi/Gujarati/Hindi number words and units ("दो", "तीन", "चार"), slip number said digit by digit, "bottle/बोतल", Hinglish mixes.
4. Don't re-speak the whole confirm sentence on every small edit if it feels annoying (that is in `useAttendant`'s prompt effect; `SET_FIELDS` creates a new `confirm` prompt on purpose).
5. Backend leftovers: two simultaneous verify calls could double-dispatch; `/api/demo/reset` is unguarded; `/api/config` hardcodes demoMode. B11 (live deploy of API: Render + Atlas) and B12 (deck draft text, due 12:00 Mon 30 Nov).

## 5. Adarsh: next UI steps (in order)

1. Tweak Clarifying/Dispatching/Closed with Adarsh (he reviews visually and gives feedback). Also apply the "question only" rule to the Dispatching phone-number prompt if wanted. Link `/donor/join` from the home screen.
2. C3 live test: `/` against the real API without `?mock=1` (`docker compose up --build`): create request → 3 alerts → accept ×2 → `fulfilled`.
3. Donor alert page `/donor/[alertId]`, `/donor/join`, `/console`: mockups first (UI gate, AGENTS.md §4).
4. A08 PWA, A09 performance (first-load JS ~236 KB gz vs 130 KB budget; the filter-blur transitions are a known deviation from "transform/opacity only"), A10 ship: demo video ≤3 min, text-only deck PDF, submit.

## 6. Cloudflare (frontend only, mock API) — LIVE

- **URL: https://haan.adarzhpawar.workers.dev** (Cloudflare Worker with static assets, account of Adarsh; HTTPS so mic/GPS work on phones). Runs the **mock API**: simulated donors, no backend.
- Redeploy after any frontend change (from the repo root):
  ```bash
  NEXT_EXPORT=1 NEXT_PUBLIC_MOCK=true npm run build -w apps/web
  cd apps/web && wrangler deploy        # config: apps/web/wrangler.jsonc, serves ./out
  ```
  (Windows PowerShell: set the two env vars with `$env:NEXT_EXPORT=1; $env:NEXT_PUBLIC_MOCK="true"` first.) One-time: `npm i -g wrangler`, `wrangler login`.
- `NEXT_EXPORT=1` makes `next.config.ts` build a static site and drops `cacheComponents`/`partialPrefetching` (not allowed in export mode). The Docker/standalone build is unchanged.
- Wrangler turned `pages project create` into a Worker named `haan`; there is no classic Pages project. Do not run `wrangler pages ...` from the repo root (it refuses in a workspace).
- When the real API is live (B11): rebuild with `NEXT_PUBLIC_API_URL=https://<api-host>` and without `NEXT_PUBLIC_MOCK`, then `wrangler deploy`.

## 6b. Known issues / gotchas found today

- **`npm run dev` only (not production):** after Yes the request is sometimes never sent (stuck on "Alerting donors…", `createRequest` actor never runs). The static production build works. Suspected cause: React Strict Mode double-mount stopping/restarting the XState actor; not confirmed. Verify new dispatch work on a production export (`NEXT_EXPORT=1 NEXT_PUBLIC_MOCK=true npm run build -w apps/web`, then serve `apps/web/out`), or investigate (`useAttendant` start/stop effect).
- Dev hydration warning `<p>` inside `<p>` is back (probably in an agy-built component); find with the browser console and fix.
- Port 3000 may be held by a stale server; check `Get-NetTCPConnection -LocalPort 3000` before debugging "stale" UI. `npm run dev:web` failed in Git Bash (exit 127); use PowerShell `npm.cmd run dev -w apps/web`.
- Headless visual testing: `scratchpad/cdp.js`-style CDP scripts work, but headless Chrome has no mic, so the voice flow cannot be driven; drive the machine with `TRANSCRIPT`/`TAP_MIC` events instead (temporarily expose `send` on `window`, and REMOVE it before committing).
- agy worker (Antigravity CLI): `agy --dangerously-skip-permissions -p "<brief>"` runs headless and works for a whole-feature brief; without that flag it is auto-denied on shell commands. It writes JSX text escapes like `·` literally (shows as text): use real characters in JSX text. Always review its output; its own browser check was not visual.

## 7. Not verified (be honest in the demo)

- No real-mic test of the new continuous listening, the typed input, or the language switch affecting the mic language.
- Nobody has run `docker compose up` from a clean clone with no `.env` (hard submission rule).
- Backend never run against a real MongoDB outside CI's test DB. API tests need a ~500 MB Mongo binary on first local run; prefer CI.
- Repo description + topics still need admin (Kushagra): `Haan: voice-first emergency blood dispatch for India. Speak a request in Hindi, Hinglish, Marathi, Gujarati or English; matching donors within 5 km are alerted and the request closes itself.` Topics: voice-first, healthcare, blood-donation, emergency-response, hackathon, india, hindi, multilingual, speech-recognition, web-speech-api, nextjs, typescript, socket-io, mongodb, docker, pwa

## 8. Design decisions (do not re-litigate)

- Palette: `--paper #F2F1EF`, `--ink #141414`, `--charcoal #232323`, `--card #2E2E2E`, `--red #E5402B`. Flat surfaces.
- Everything that appears blurs in; text changes in place with BlurText/Reveal. The grey card never disappears; its content crossfades (`CardSwap`).
- Language picker lives only at the bottom, as a wheel in the grey card, with Done as the centre pill.
- Logic in `features/`/`lib/`, visuals in `components/`. Use `:where()` for resets (`.phone button` once overrode component classes; `.phone button.pill--dark` exists for the same reason).

## 9. Working agreements

- AGENTS.md rules apply. One task = one branch = one PR; squash-merge; commit trailers after a blank line.
- **Never symlink node_modules into a git worktree** (it once deleted 87 repo files). Use CI for API tests.
- Cheap-agent policy (Adarsh, 30 Nov): well-specified low-risk work goes to a cheap agent and is verified (tests untouched, `tsc`, vitest, screenshots); anything critical is done by the lead.
- Merge at every checkpoint; never batch to the end.
