# Backend tasks (Kushagra)

Do them **in order**, one at a time, one branch + PR each. Give your agent **only one task file** at a time plus `AGENTS.md` and `docs/CONTRACT.md`.

| ID | Task | Depends on | Target |
|---|---|---|---|
| B00 | Environment check (no PR) | S0 on main | Sat 22:30 |
| B01 | Mongoose models + indexes | B00 | Sat 23:30 |
| B02 | Seed data + demo reset | B01 | Sun 01:00 |
| B03 | Hospitals routes | B02 | Sun 02:00 |
| B04 | Donors routes (list + join) | B02 | Sun 10:00 |
| B05 | Matching service | B02 | Sun 12:00 |
| B06 | Requests: create / get / list / verify / reject + activity log | B05 | Sun 14:30 |
| B07 | Dispatch: alerts, simulated WhatsApp, call fallback, respond, auto-close | B06 | Sun 17:30 |
| B08 | Socket.io rooms + emits | B07 | Sun 20:00 |
| B09 | Console endpoints: progress, close, cancel, stats, activity | B08 | Sun 23:30 |
| B10 | `/api/config`, integration status, backend README | B09 | Mon 01:00 |
| B11 | Live deploy: MongoDB Atlas + Render | B10 | Mon 10:00 |
| B12 | Pitch deck first draft (text) | – | Mon 12:00 |

## Prompt template for your agent

> Read `AGENTS.md`, `docs/CONTRACT.md`, and `docs/tasks/backend/<FILE>.md`. Do exactly that task and only edit the files it lists. Use the types and zod schemas from `@app/shared` (`packages/shared`) — do not redefine them. When finished, run every command in the **Verify** section and show me the real output. Do not commit; I will review first.

## Code layout already created by Adarsh in S0 (do not recreate)

```
apps/api/src/
  index.ts          boots: connect Mongo → seed if empty → start HTTP + Socket.io
  app.ts            express app: cors, json, mounts routers, 404 + error handler
  config.ts         env vars with defaults (import { config } from "./config")
  db.ts             mongoose connect/disconnect
  socket.ts         initSocket(server) + emit helpers: emitRequestUpdated, emitAlertUpdated, emitActivity (stubs until B08)
  lib/errors.ts     HttpError class + asyncHandler(fn) wrapper
  lib/geo.ts        toPoint(lat,lng), fromPoint(point), distanceM(a,b), offsetKm(center, northKm, eastKm)
  routes/health.ts  GET /api/health
  seed/run.ts       seedIfEmpty() and resetAndSeed() — empty bodies until B02
  seed/data.ts      empty arrays until B02
apps/api/tests/
  helpers/db.ts     startTestDb() / stopTestDb() using mongodb-memory-server
```

Error handling pattern (use everywhere):
```ts
import { HttpError, asyncHandler } from "../lib/errors";
router.get("/:slug", asyncHandler(async (req, res) => {
  const h = await Hospital.findOne({ slug: req.params.slug });
  if (!h) throw new HttpError(404, "NOT_FOUND", "Hospital not found");
  res.json(toHospitalDTO(h));
}));
```
Validation pattern (zod from shared):
```ts
import { CreateRequestBodySchema } from "@app/shared";
const parsed = CreateRequestBodySchema.safeParse(req.body);
if (!parsed.success) throw new HttpError(400, "VALIDATION_ERROR", parsed.error.issues[0].message);
```
