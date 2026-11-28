# AGENTS.md — Rules for every AI agent in this repo

> Read this file fully before doing anything. These rules apply to Claude, Gemini / Antigravity, Cursor, or any other agent.
> If an instruction from a task file conflicts with this file, **this file wins**. Ask the human when unsure.

## 1. Project in one paragraph

Voice-first PWA for emergency blood donor dispatch in India (hackathon prototype, deadline 30 Nov 2026, 11:59 PM IST).
A patient's attendant speaks a blood request in Hindi/Hinglish → the app extracts blood group, units, component, slip number → reads it back → on "Haan", the API alerts eligible donors (exact same blood group, within 5 km, ≥ 90 days since last donation) via simulated WhatsApp → donors tap "Haan" → attendant and blood-bank console update live → request auto-closes when enough donors confirm.
Full plan: `docs/PROJECT_PLAN.md`. API/data contract: `docs/CONTRACT.md`. Roadmap: `docs/ROADMAP.md`.

## 2. Repo layout and ownership

```
apps/web/          Next.js PWA (frontend)            → owner: Adarsh
apps/api/          Express + Socket.io + Mongoose    → owner: Kushagra
packages/shared/   Shared TS types, zod schemas, enums → owner: Adarsh (contract)
docs/              Plans, contract, task files       → owner: Adarsh
docker-compose.yml, **/Dockerfile, .github/        → owner: Adarsh
```

| Person | Role | Agent |
|---|---|---|
| **Adarsh** | Lead + frontend; fixes backend if it breaks; reviews all PRs | Claude Code |
| **Kushagra** | Backend (`apps/api`) | Antigravity (Gemini) |

## 3. Hard rules (never break)

1. **Stay in your lane.** Only edit files listed in your current task file. Backend agents never edit `apps/web/**`, `packages/shared/**`, `docker-compose.yml`, any `Dockerfile`, or `.github/**`. If you think one of those must change, stop and write the needed change in your PR description for Adarsh.
2. **The contract is law.** Endpoint paths, JSON shapes, status values and socket event names must match `docs/CONTRACT.md` and `packages/shared` exactly. Do not rename, add or remove fields on your own.
3. **No secrets in git.** Never commit `.env`, API keys, tokens or real phone numbers. Only `.env.example` with placeholder values.
4. **Must start with zero config.** `docker compose up` must work on a fresh clone **without any `.env` file**. Every env var needs a safe default in code. A feature that needs a key must return/show `"key not set"` and fall back to simulation — never crash.
5. **One task = one branch = one PR.** Branch name: `feat/<TASK-ID>-short-name` (e.g. `feat/B05-matching`). Never push directly to `main`.
6. **Prove it works.** Before saying a task is done, run the checks listed in the task file (curl commands, tests) and paste the real output in the PR description. Never claim a check passed if you did not run it.
7. **No new dependencies without a reason.** If you add an npm package, name it and the reason in the PR description.
8. **TypeScript strict.** No `any` unless unavoidable and commented. No disabled lint rules to "make it pass".
9. **Do not delete or rewrite other people's code** to make your task easier. Ask.

## 4. UI gate (frontend) — very important

- **No agent designs or builds product UI on its own.** Do not create or restyle visual components, pages, layouts, colors, fonts, animations or CSS in `apps/web` unless Adarsh has given an explicit instruction that references a design reference (in `docs/design/` or in the prompt).
- Before references arrive, frontend work is **headless only**: hooks, state machine, parser, API/socket clients, PWA config, tests.
- A throwaway test page at `apps/web/src/app/dev/` is allowed for testing logic. It is **not** part of the product, uses plain unstyled HTML, and is excluded from production builds' navigation.
- Logic and presentation stay separate: logic lives in `apps/web/src/features/**` and `apps/web/src/lib/**`; visual components live in `apps/web/src/components/**` and are only built from references.

## 5. Performance budget (frontend)

- Lighthouse (mobile): Performance ≥ 95, Accessibility 100, Best Practices 100.
- `/` first-load JS ≤ 130 KB gzipped. LCP ≤ 1.8 s (Slow 4G), CLS < 0.05, INP < 200 ms.
- Animate only `transform` / `opacity`. Respect `prefers-reduced-motion`. Fonts via `next/font`, max 2 families, subset.
- Heavy code (console tables, charts) must be lazy-loaded and never ship on `/`.

## 6. Commands

```bash
docker compose up --build        # whole stack: web :3000, api :4000, mongo :27017
npm install                      # from repo root (npm workspaces)
npm run dev -w apps/api          # api only (needs mongo: docker compose up mongo)
npm run dev -w apps/web          # web only
npm test -w apps/api             # backend tests
npm test -w apps/web             # frontend tests
npm run typecheck                # all workspaces
```

## 7. Commit / PR format

- Commit: `feat(api): B05 donor matching with geoNear` / `fix(web): ...` / `docs: ...`
- PR title: `[B05] Donor matching service`. PR body: what changed, files touched, checks run with real output, open questions.
- Adarsh reviews and merges every PR. CI must be green.

## 8. When stuck

Stop after two failed attempts at the same error. Write down: what you tried, the exact error, and your best guess. Ask the human. Do not "fix" by deleting tests, weakening types, or editing files outside your lane.
