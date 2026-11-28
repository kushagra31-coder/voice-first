# Session handoff — Adarsh (frontend/lead)

_Last updated: Sat 28 Nov 2026 · `main` @ `a68c915` · next session starts here._

## 1. State in one look

| Area | Status |
|---|---|
| S0 scaffold (monorepo, Docker, CI, shared contract) | ✅ merged (C0 passed) |
| A01 voice engine · A02 parser (+A02b fuzzy) · A03 state machine · A04 copy · A05 API/socket + mock · A06 `/dev` | ✅ merged (PR #2, #3) |
| Web tests / typecheck / build | 332/332 pass · clean · `next build` OK |
| Backend (Kushagra, B00–B12) | ⏳ no backend PR on `main` yet — check `gh pr list` first |
| UI (A07) | ⛔ waiting for design references (UI gate, AGENTS.md §4) |
| Open PRs | none |

## 2. What exists (frontend, all headless)

- `apps/web/src/features/parser/` — `parseRequest(text)` (blood group, units, component, slip, language), `parseForField(text, field)` lenient re-ask, `phoneticKey` sound matching across Devanagari/Gujarati/Latin, yes/no, field choice, phone.
- `apps/web/src/features/attendant/machine.ts` — XState v5, states `idle → listening → clarifying → confirming → dispatching → closed`. Prompts stored as `{key, params, id}`. Prompt `noise` = low confidence; `notUnderstood` = heard but unparseable (re-asks the same field).
- `apps/web/src/features/attendant/copy.ts` — `getCopy(key, lang, params)` in hi/mr/gu/en.
- `apps/web/src/features/attendant/useAttendant.ts` — **the hook the real UI will use**: state, `tapMic`, `stop`, `send`, `interim`, `level`, `isListening`, `lastSpoken`, `log`. Speaks each prompt, auto-listens, GPS → nearest hospital, live socket updates.
- `apps/web/src/features/voice/` — `listenOnce` (5 alternatives), `speak`, `startMicLevel` (3 s noise detector).
- `apps/web/src/lib/` — `getApi()` (mock with `?mock=1` or `NEXT_PUBLIC_MOCK=true`), `api.ts`, `socket.ts`, `mock-api.ts`.
- `/dev` — unstyled harness. **Not product.**

## 3. How to resume

```bash
cd "E:/Projects/College  Hackathons/voice first"
git checkout main && git pull
npm install                      # if package-lock changed (Kushagra's PRs)
npm run dev:web                  # → http://localhost:3000/dev?mock=1&h=my-hospital  (Chrome, allow mic + location)
docker compose up --build        # whole stack, needed for C3 (real API)
gh pr list -R kushagra31-coder/voice-first   # review Kushagra's PRs first
```

## 4. Next steps (in order)

1. **Re-test "platelets" in `/dev` (Chrome).** If a word still fails, copy the `[stt] final … [alts: …]` log line and add that spelling to `parser/fuzzy.test.ts`, then fix.
2. **Review + merge Kushagra's PRs** (B01–B07). Checks: CI green, matches `docs/CONTRACT.md`, real curl output in the PR body.
3. **Checkpoint C3**: open `/dev` (no `?mock=1`) against the real API → create request → 3 alerts → Accept ×2 → request `fulfilled`. Fix any contract mismatch on whichever side is wrong.
4. **UI references** → `docs/design/` (deadline was Sun 29 Nov 10:00, see `docs/design/README.md`). Then HTML mockups with Opus → A07a attendant `/`, A07b donor pages, A07c console.
5. A08 PWA (Serwist, manifest, icons, QR) → A09 performance budget (AGENTS.md §5) → A10 deploy (Vercel + Render + Atlas, HTTPS for mic/GPS on phones), video, deck, submit by **20:00 Mon 30 Nov**.

## 5. Open decisions

- Product name (placeholder "Blood Dispatch").
- Live link host: Vercel + Render + Atlas vs. cloudflared tunnel.

## 6. Working agreements (keep doing)

- **Neon tasks** (cheap Antigravity agent): owner writes tests + spec in `docs/tasks/frontend/NEON_TASKS.md` first; run `agy -p "…" --model gemini-pro-orchestrator-neon --mode accept-edits --settings '{"permissions":{"allow":["command(cd apps/web && npx vitest run <folder>)"]}}'`. Agent: no git, no npm install, no test edits, own folder only.
- **Verify Neon output**: `git diff --stat HEAD -- '*.test.ts'` (tests untouched) → run tests → `tsc` → grep for hard-coded test strings → try unseen sentences (holdout). Two false matches were caught this way in A02b.
- One task = one branch = one PR, **squash-merge**. Commit with a blank line before the trailers (`-m subject -m trailers` or heredoc).
- Merge at every checkpoint (ROADMAP §3a); never batch to the end.
