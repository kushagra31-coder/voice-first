# B09 — Console endpoints: progress, close, cancel, stats, activity

**Branch:** `feat/B09-console` · **Depends on:** B08

## Goal
Endpoints 6, 12, 13, 14, 19 from `docs/CONTRACT.md` §4 and dispatch rules 6–7 from §6.

## Files you may create/edit
- `apps/api/src/services/requests.ts` — add `cancelRequest`, `closeRequest`, `setAlertProgress`
- `apps/api/src/services/stats.ts` (new)
- `apps/api/src/routes/requests.ts` — add cancel/close
- `apps/api/src/routes/alerts.ts` — add progress
- `apps/api/src/routes/hospitals.ts` — add stats
- `apps/api/src/routes/activity.ts` (new) + mount in `app.ts`
- `apps/api/tests/console.test.ts`

## Logic

### `setAlertProgress(alertId, progress: "arrived" | "donated")` → `POST /api/alerts/:id/progress`
- Validate body with `ProgressBodySchema`.
- Alert must be `accepted` → else 409 `INVALID_STATE`.
- `arrived` only from `none`; `donated` from `none` or `arrived`. Otherwise 409.
- Log `donor_arrived` ("Rahul Verma arrived at blood bank") / `donor_donated` ("Rahul Verma donated 1 unit").
- After `donated`: if request is `fulfilled` **and** every `accepted` alert is `donated` → complete the request (see `completeRequest` below).
- Emit request + alert updates. Return `RequestDTO`.

### `completeRequest(request)` (internal helper)
`status: "completed"`, `closedAt: now`, clear `activeRequestId` on all donors of accepted alerts, log `request_completed`, emit.

### `closeRequest(id)` → `POST /api/requests/:id/close`
- Allowed from `alerting` or `fulfilled`, else 409.
- All `sent` alerts → `cancelled` (+ `clearTimersForRequest`), then `completeRequest`.

### `cancelRequest(id)` → `POST /api/requests/:id/cancel`
- Allowed from `pending_verification`, `alerting`, `fulfilled`, else 409.
- All `sent` alerts → `cancelled` (+ clear timers); clear `activeRequestId` on accepted donors; `status: "cancelled"`, `closedAt: now`; log `request_cancelled`; emit.

### `GET /api/hospitals/:slug/stats` → `StatsDTO`
```ts
const open = ["pending_verification", "alerting", "fulfilled"];
const reqIds = (await BloodRequest.find({ hospitalId }, { _id: 1 })).map((r) => r._id);
const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
openRequests        = BloodRequest.countDocuments({ hospitalId, status: { $in: open } })
pendingVerification = BloodRequest.countDocuments({ hospitalId, status: "pending_verification" })
donorsOnTheWay      = Alert.countDocuments({ requestId: { $in: reqIds }, status: "accepted", progress: "none" })
unitsCollectedToday = Alert.countDocuments({ requestId: { $in: reqIds }, progress: "donated", updatedAt: { $gte: midnight } })
```

### `GET /api/activity?hospitalSlug=&requestId=&limit=50`
- `hospitalSlug` required (400 if missing, 404 if unknown). `requestId` optional filter. `limit` default 50, max 200.
- Newest first → `ActivityDTO[]`.

## Test (`tests/console.test.ts`)
1. O− 2 units → accept 2 → request `fulfilled` → `arrived` on alert 1 → `donated` on both → request `completed`, both donors' `activeRequestId` null.
2. `progress: "arrived"` on a `cancelled` alert → 409.
3. Cancel an `alerting` request → its `sent` alerts become `cancelled`.
4. Close a `fulfilled` request → `completed`.
5. Stats after test 1 → `unitsCollectedToday: 2`, `donorsOnTheWay: 0`.
6. Activity list → newest first, has `requestCode`, `limit=1` returns 1.

## Verify
```bash
npm run typecheck -w apps/api && npm test -w apps/api
curl -s http://localhost:4000/api/hospitals/my-hospital/stats
curl -s "http://localhost:4000/api/activity?hospitalSlug=my-hospital&limit=5"
```

## PR
Title `[B09] Console endpoints`.
