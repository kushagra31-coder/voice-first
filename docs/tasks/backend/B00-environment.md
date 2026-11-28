# B00 — Environment check (no PR)

**Goal:** confirm your machine runs the stack and your agent follows the repo rules. No code changes.

## Steps
1. Install: Git, Node 22+, Docker Desktop (start it, wait for "Engine running"), Chrome, Antigravity.
2. Clone and run:
   ```bash
   git clone https://github.com/kushagra31-coder/voice-first.git
   cd voice-first
   docker compose up --build
   ```
3. In another terminal:
   ```bash
   curl -s http://localhost:4000/api/health
   ```
   Expected: `{"ok":true,"db":"up"}`
4. Open http://localhost:3000 in Chrome — a page loads (it will be plain until UI is built).
5. Stop with `Ctrl+C`. Then try local dev mode:
   ```bash
   docker compose up -d mongo
   npm install
   npm run dev -w apps/api
   ```
   `curl -s http://localhost:4000/api/health` again → same output.
6. `npm test -w apps/api` → passes (the skeleton has one sample test).
7. Set git identity to an email verified on your GitHub account:
   ```bash
   git config user.email "your-verified@email.com"
   ```
8. **Agent rules check.** Open the repo in Antigravity and ask:
   > "List the hard rules you must follow in this repo and which folders you are not allowed to edit."

   It must mention: only edit files in the task, never `apps/web` / `packages/shared` / Docker / `.github`, follow `docs/CONTRACT.md`, no secrets, one branch + PR per task, run checks. If it doesn't, add `AGENTS.md` to the agent's rules (Antigravity: Customizations → Rules) or start each prompt with "Read AGENTS.md first".
9. **GitHub:** turn on branch protection for `main` (see `docs/WORKFLOW.md` §2).

## Done when
- [ ] health check OK in Docker and in local dev
- [ ] `npm test -w apps/api` passes
- [ ] agent can state the rules
- [ ] branch protection on `main` enabled
- [ ] message Adarsh: "B00 done"
