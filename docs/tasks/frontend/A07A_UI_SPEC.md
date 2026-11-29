# A07a — Attendant UI, part 1: Home, Screen 01 (Idle), Screen 02 (Listening)

Owner: Adarsh (design approved by Adarsh on 29 Nov). Worker: Antigravity (gemini-4-hydrogen). Reviewer/verifier: Claude Code.
Design source of truth (open these in a browser, and read their HTML/CSS): `docs/design/home.html` (Home → Idle, interactive) and `docs/design/attendant.html` (screens 01 and 02). Tokens: `docs/design/BRIEF.md`. Mark/loader/orb SVG: `docs/design/brand/haan-mark.svg`.
**Port the design pixel-for-pixel. Do not invent or restyle anything.** The UI gate in AGENTS.md §4 is satisfied: Adarsh explicitly asked for this build.

## What to build (one route: `/`)
A single mobile-first screen (max width 440 px, centred; full viewport height on phones, the design is 360 × 780) with three visual states:

1. **Home** (before the user taps *Find blood*): full-height paper background, `Haan` text at the top, the six-bar mark in the centre (static), tagline "One word saves a life." above a red *Find blood* pill. Pill sits exactly where the Idle *Tap to speak* pill sits.
2. **Screen 01 — Idle** (after *Find blood*): the transition in `home.html` (paper card slides up to 420 px height, mark glides up/scales/rotates 120°, top bar + grey card + dock fade in staggered, Find-blood pill crossfades into the *Tap to speak* pill). Content: top bar (settings icon, `Haan`, `HI`), static mark, grey card with city (small caps) / hospital name (big serif) / "Change location" link, dock (keyboard round button, red *Tap to speak* pill, `HI` round button).
3. **Screen 02 — Listening**: top bar (back arrow, `Haan`, `HI`), centred animated **orb** (the six-bar mark whose bar length follows the live mic level), grey card "Transcript" with the live interim text + red LIVE tag, dock with red *Stop* pill (square icon) between the same round buttons. No "Listening…" text, no timer.

The Home → Idle transition plays once. Tapping `Haan` in Idle goes back to Home (as in `home.html`).

## Data (use the existing headless hook — do NOT modify it)
`useAttendant({ api: getApi(), hospitalSlug, voice: true })` from `@/features/attendant/useAttendant` returns `{ snapshot, send, tapMic, stop, interim, level, isListening, lastSpoken, ... }`.
- `hospitalSlug` = `new URLSearchParams(location.search).get("h")` (read in an effect / client component only).
- City + hospital name: `snapshot.context.hospital?.city` and `.name`. If `hospital` is null show nothing for them yet (skeleton: just keep the space; no fake data).
- Idle ↔ Listening: `snapshot.matches("idle")` / `snapshot.matches("listening")`. *Tap to speak* calls `tapMic`; *Stop* calls `stop`.
- Orb: `level` is 0..1 (mic level). Smooth it; each of the 6 bars gets `scaleX = 0.45 + level*1.1*(0.65+0.35*sin(t*2.1 + i*1.7))` (see the JS in the mockups). Use a `requestAnimationFrame` loop that writes a CSS variable `--s` on each bar; **animate only `transform`/`opacity`**. When `prefers-reduced-motion`, do not run the rAF loop (render a fixed `--s: .8`).
- Transcript text: `interim` (render the last word faded as in the mockup, with the caret).
- Hindi/Hinglish text must render in Devanagari-capable font (Mukta covers it).
- Any other machine state (clarifying, confirming, dispatching, closed) is **out of scope** for this task: render the Listening layout with the orb at rest and show `lastSpoken` centred in the grey card, no new design. Leave a `// TODO(A07a-2)` comment where the later screens plug in.
- The `/dev` page and everything under `apps/web/src/app/dev/` must keep working untouched.

## Files you may create / edit (nothing else)
- `apps/web/src/app/page.tsx`, `apps/web/src/app/layout.tsx`, `apps/web/src/app/globals.css`
- `apps/web/src/components/**` (new): suggested split — `attendant/AttendantApp.tsx` (client, owns the hook + the home/idle phase), `attendant/Mark.tsx` (SVG: variants `static`, `orb`, `loader`), `attendant/TopBar.tsx`, `attendant/Dock.tsx`, `attendant/Pill.tsx`, `attendant/IdleCard.tsx`, `attendant/TranscriptCard.tsx`, `ui/icons.tsx` (inline SVG icons copied from the mockup's sprite).
**Forbidden:** `apps/web/src/features/**`, `apps/web/src/lib/**`, any `*.test.ts`, `packages/**`, `apps/api/**`, docker/CI files, `package.json`, `docs/**`. No `git`, no `npm install`. No new dependencies.

## Rules (from AGENTS.md §5 and the design)
- Fonts via `next/font/google`: **Instrument Serif** (400) and **Mukta** (400, 600, 700; subsets `latin` + `devanagari`). Expose as CSS variables `--font-serif`, `--font-sans`. Max 2 families.
- Tokens as CSS variables in `globals.css` (`--paper #F2F1EF`, `--ink #141414`, `--charcoal #232323`, `--card #2E2E2E`, `--card-2 #3A3A3A`, `--muted-on-light #5A5A5A`, `--muted-on-dark #A8A8A8`, `--on-dark #EDEDED`, `--red #E5402B`, `--red-2 #F26A4B`). Tailwind may be used, but values must equal the mockup's. Flat surfaces: no shadows, no gradients.
- Tap targets ≥ 48 px, visible focus ring, `aria-label` on every icon-only button, `lang="hi"` on Devanagari text, `html lang="en"` in layout (UI is English).
- Respect `prefers-reduced-motion` (no transition/animation, instant state change).
- Page title `Haan`, description "Voice-first emergency blood dispatch". Keep `viewport` export; add `themeColor: "#F2F1EF"`.
- `/` first-load JS must stay ≤ 130 KB gzipped; do not import anything heavy. Client component only where needed.
- Keyboard button, `HI` buttons, settings icon, back arrow, "Change location": render and make them focusable; they may be no-ops for now (`// TODO`), except `HI` which may just be a button with no handler.

## Acceptance checks (run these and paste the real output in your final message)
1. `cd apps/web && npx tsc --noEmit` — clean.
2. `cd apps/web && npx vitest run` — all existing tests still pass (332).
3. `npm run build -w apps/web` — succeeds.
4. Visual: your page at 360 × 780 matches `docs/design/home.html` (Home and `#idle`) and screens 01–02 of `docs/design/attendant.html`. State explicitly anything that differs.
Do not claim a check passed if you did not run it.
