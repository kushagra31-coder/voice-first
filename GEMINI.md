# GEMINI.md

All rules for this repo live in `AGENTS.md` at the repo root. Before doing any task, open and read `AGENTS.md` fully, then read the single task file you were given (for example `docs/tasks/backend/B05-matching.md`) and `docs/CONTRACT.md`.

@AGENTS.md

Short version of the most important rules:
1. Only edit files listed in your current task file. Never edit `apps/web/**`, `packages/shared/**`, `docker-compose.yml`, any `Dockerfile`, or `.github/**`.
2. Match `docs/CONTRACT.md` exactly (paths, JSON fields, status values, socket events).
3. Never commit `.env` or keys. The app must start with `docker compose up` and no `.env`.
4. One task = one branch `feat/<TASK-ID>-name` = one PR. Never push to `main`.
5. Run the checks in the task file and paste real output in the PR. Never claim a check passed without running it.
6. Stuck after two tries → stop and ask.
