# WORKFLOW.md — Setup and day-to-day workflow

## 1. One-time setup (each person)

### Install
| Tool | Version | Check |
|---|---|---|
| Git | any recent | `git --version` |
| Node.js | 22 or newer | `node --version` |
| Docker Desktop (WSL 2 engine on Windows) | latest | `docker compose version` |
| Editor + agent | Adarsh: Claude Code · Kushagra: Antigravity | – |
| Chrome | latest | Web Speech API works in Chrome/Edge only |

### Clone and run
```bash
git clone https://github.com/kushagra31-coder/voice-first.git
cd voice-first
docker compose up --build          # first run takes a few minutes
```
Open:
- http://localhost:3000 — PWA
- http://localhost:4000/api/health — should return `{"ok":true,"db":"up"}`

### Local dev without rebuilding containers
```bash
docker compose up mongo            # only the database
npm install                        # repo root, installs all workspaces
npm run dev -w apps/api            # api with hot reload on :4000
npm run dev -w apps/web            # web with hot reload on :3000
```

### Git identity
Use an email that is verified on your GitHub account, or commits won't count on your profile.
```bash
git config user.name  "Your Name"
git config user.email "your-verified@email.com"
```

### Agent rules check (Kushagra, first session)
Antigravity must load `AGENTS.md`. In your first session, ask the agent:
> "List the hard rules you must follow in this repo and which folders you are not allowed to edit."

If it can't list the rules from `AGENTS.md` (stay in `apps/api`, match `docs/CONTRACT.md`, no secrets, one PR per task, run checks), paste the contents of `AGENTS.md` into the agent's rules/customization settings, or start every task prompt with "Read AGENTS.md first."

---

## 2. GitHub settings (Kushagra, repo owner — after the first commit lands on `main`)

1. Settings → Branches → Add rule for `main`:
   - ✅ Require a pull request before merging (1 approval)
   - ✅ Require status checks to pass → select the `ci` check
   - ✅ Do not allow bypassing (optional; keep off if Adarsh needs emergency fixes)
2. Settings → Collaborators → Adarsh must have **Write** or **Maintain** (Maintain lets him merge PRs and manage labels).

---

## 3. How each task flows

```
pick task file  →  branch  →  agent builds  →  run checks  →  PR  →  Adarsh reviews  →  merge  →  next task
```

1. **Pick** the next task from `docs/ROADMAP.md` (your column, in order).
2. **Branch** from fresh `main`:
   ```bash
   git checkout main && git pull
   git checkout -b feat/B05-matching
   ```
3. **Prompt your agent** (copy this template):
   > Read `AGENTS.md`, `docs/CONTRACT.md` and `docs/tasks/backend/B05-matching.md`. Do exactly that task, only in the files it lists. When finished, run every check in the "Verify" section and show me the real output.
4. **Check it yourself.** Run the verify commands. Read the diff (`git diff main`). If the agent touched files outside the task's list, revert those.
5. **Commit and push:**
   ```bash
   git add apps/api
   git commit -m "feat(api): B05 donor matching with geoNear"
   git push -u origin feat/B05-matching
   gh pr create --title "[B05] Donor matching service" --body "…what changed, verify output…"
   ```
6. **Review:** Adarsh reviews (with `/code-review`), requests fixes or merges. CI must be green.
7. **Small fixes after review:** push more commits to the same branch.

### Rules of thumb
- Small PRs merge fast. Do not stack 3 tasks in one PR.
- Pull `main` before starting each task.
- If `packages/shared` or the contract needs a change, message Adarsh — don't edit it.
- Merge conflicts in `apps/api` → Kushagra resolves; anywhere else → Adarsh.

---

## 4. Testing the API quickly

```bash
curl -s localhost:4000/api/health
curl -s localhost:4000/api/hospitals | npx -y json
curl -s -X POST localhost:4000/api/demo/reset
```
On Windows PowerShell use `curl.exe` instead of `curl`, or run these from Git Bash.

MongoDB GUI (optional): MongoDB Compass → `mongodb://localhost:27017/blood`.

---

## 5. Communication

- Blocked > 30 min → message the other person immediately with the exact error.
- Every merged PR → one line in the team chat: `merged B05 — matching works, funnel 5/4/3/3`.
- Syncs at the times in `docs/ROADMAP.md`.
