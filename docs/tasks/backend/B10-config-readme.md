# B10 — `/api/config`, integration status, backend README

**Branch:** `feat/B10-config` · **Depends on:** B09

## Goal
Endpoint 2 from `docs/CONTRACT.md` §4, and make sure the backend is fully documented and starts with zero config.

## Files you may create/edit
- `apps/api/src/routes/config.ts` (new) + mount in `app.ts`
- `apps/api/README.md`
- `apps/api/tests/config.test.ts`

## `GET /api/config` → `ConfigDTO`
```ts
{
  demoMode: true,                                   // always true in the prototype
  autoVerify: config.autoVerify,
  autoAccept: config.demoAutoAccept,
  callFallbackSeconds: config.callFallbackSeconds,
  integrations: {
    whatsapp:  whatsappEnabled()  ? "live" : "key not set",
    voiceCall: voiceCallEnabled() ? "live" : "key not set",
    sarvam:    config.sarvamApiKey ? "live" : "key not set",
  },
}
```
**Never** return any key value, only the status string.

## `apps/api/README.md` sections
1. What the API does (3 lines)
2. Run: Docker and local dev commands
3. Env vars table (copy from CONTRACT §8, backend rows only)
4. Endpoint list (method, path, one line each)
5. Socket events (one table)
6. Demo reset + the seed story (MY Hospital, O−, funnel 5/4/3/3)

## Zero-config check (most important part of this task)
1. Make sure `.env` does not exist: `ls -a` at repo root.
2. `docker compose down -v && docker compose up --build`
3. `curl -s http://localhost:4000/api/config` → all integrations `"key not set"`.
4. Run the full demo flow with curl (reset → create O− request → respond yes twice → request fulfilled) and paste the output.
5. If any env var used in `apps/api/src` is missing from the root `.env.example`, **list it in the PR** (Adarsh will add it — you don't edit `.env.example`).

Find all env vars used:
```bash
grep -rn "process.env" apps/api/src
```

## Test (`tests/config.test.ts`)
1. `GET /api/config` → 200, `integrations.whatsapp === "key not set"` when no key.
2. Response JSON string does not contain the value of any env var you set in the test (set `config.whatsappToken = "SECRET123"` → body has `"live"` and does **not** contain `SECRET123`).

## PR
Title `[B10] Config endpoint + backend README`.
