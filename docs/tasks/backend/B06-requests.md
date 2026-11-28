# B06 — Requests: create / get / list / verify / reject + activity log

**Branch:** `feat/B06-requests` · **Depends on:** B05

## Goal
Endpoints 7, 8, 9, 10, 11 from `docs/CONTRACT.md` §4, the `RequestDTO` mapper, and an activity logging helper.
Dispatch itself (creating alerts) is B07 — here you call a placeholder.

## Files you may create/edit
- `apps/api/src/services/activity.ts` (new)
- `apps/api/src/services/requests.ts` (new — business logic)
- `apps/api/src/services/dispatch.ts` (new — **only** the placeholder below)
- `apps/api/src/services/dto.ts` — add `toAlertSummaryDTO`, `toRequestDTO`, `toActivityDTO`
- `apps/api/src/routes/requests.ts` (new)
- `apps/api/src/routes/donors.ts` — only replace the `TODO(B06)` with a `donor_joined` log
- `apps/api/src/app.ts` — only mount the router
- `apps/api/tests/requests.test.ts`

## `services/activity.ts`
```ts
export async function logActivity(input: {
  hospitalId: Types.ObjectId; requestId?: Types.ObjectId | null;
  type: ActivityType; message: string; meta?: Record<string, unknown>;
}): Promise<ActivityDoc> {
  const doc = await Activity.create({ ...input, requestId: input.requestId ?? null, meta: input.meta ?? {} });
  const dto = await toActivityDTO(doc);
  const hospital = await Hospital.findById(input.hospitalId);
  emitActivity(dto, hospital!.slug);   // from ../socket (stub until B08)
  return doc;
}
```

## DTO mappers (add to `dto.ts`)
- `toAlertSummaryDTO(alert, donor)` → `AlertSummaryDTO`. `phone` = `donor.phone` only if `alert.status === "accepted"`, else `null`. `phoneMasked` always.
- `toRequestDTO(requestId)` **async**: loads request, hospital, alerts (+ their donors), returns `RequestDTO`. Alerts sorted by `distanceKm` asc. `attendantPhoneMasked` = `maskPhone(phone)` or `null`.
- `toActivityDTO(activity)` async: includes `requestCode` (load request code if `requestId`, else `null`).

## `services/dispatch.ts` placeholder (B07 replaces the body)
```ts
export async function dispatchRequest(requestId: Types.ObjectId): Promise<void> {
  // TODO(B07): create alerts, simulate notifications, schedule call fallback
}
```

## `services/requests.ts`

### `createRequest(body: CreateRequestBody): Promise<RequestDTO>`
1. Validate with `CreateRequestBodySchema` (from `@app/shared`) → 400.
2. Find hospital by `hospitalSlug` → 404.
3. Location check:
   - `body.demoMode === true` → `"demo_bypass"`
   - `body.location == null` → `"manual"`
   - `distanceM(body.location, hospitalLatLng) <= 500` → `"matched"`
   - else throw `422 LOCATION_MISMATCH` "You seem to be away from this hospital".
4. Duplicate check:
   ```ts
   await BloodRequest.exists({ hospitalId: h._id, slipId: body.slipId,
     status: { $in: ["pending_verification", "alerting", "fulfilled"] } })
   ```
   → 409 `DUPLICATE_REQUEST`.
5. Create with `code: "BR-" + random 4 digits` (retry if code exists), `status: "pending_verification"`, `verification: "pending"`.
6. `logActivity(type "request_created", message "New request BR-4821: 2 units O- whole_blood (slip 4821)")`.
7. If `config.autoVerify` → `await verifyRequest(id)`.
8. `emitRequestUpdated(await toRequestDTO(id))`. Return the DTO.

### `verifyRequest(id)`
- Only from `pending_verification`, else 409 `INVALID_STATE`.
- Set `verification: "verified"`, `status: "alerting"`, log `request_verified` ("Slip 4821 verified"), `await dispatchRequest(id)`, emit, return DTO.

### `rejectRequest(id)`
- Only from `pending_verification`, else 409.
- Set `verification: "rejected"`, `status: "rejected"`, `closedAt: now`, log `request_rejected`, emit, return DTO.

## Routes (`routes/requests.ts`)
- `POST /api/requests` → 201 `createRequest(req.body)`
- `GET /api/requests?hospitalSlug=` → `RequestDTO[]` newest first (`hospitalSlug` required → 400 if missing; unknown → 404)
- `GET /api/requests/:id` → invalid ObjectId or not found → 404
- `POST /api/requests/:id/verify` → `verifyRequest`
- `POST /api/requests/:id/reject` → `rejectRequest`

## Test (`tests/requests.test.ts`)
Seeded DB, `config.autoVerify` set per test (set it directly on the imported `config` object).
1. autoVerify **off**: valid create → 201, `status: "pending_verification"`, `code` matches `/^BR-\d{4}$/`, `locationCheck: "demo_bypass"`.
2. Same body again → 409 `DUPLICATE_REQUEST`.
3. `demoMode: false`, location 22.80/75.95 → 422 `LOCATION_MISMATCH`.
4. `demoMode: false`, location null → 201, `locationCheck: "manual"`.
5. verify → `status: "alerting"`, `verification: "verified"`. verify again → 409.
6. New request → reject → `status: "rejected"`. Then a new request with the **same slip** is allowed (201).
7. autoVerify **on**: create → response already `status: "alerting"`.
8. After create, `Activity.countDocuments({ type: "request_created" }) >= 1`.

## Verify
```bash
npm run typecheck -w apps/api && npm test -w apps/api
curl -s -X POST http://localhost:4000/api/requests -H "Content-Type: application/json" \
  -d '{"hospitalSlug":"my-hospital","bloodGroup":"O-","units":2,"component":"whole_blood","slipId":"4821","transcript":"test","language":"hi","attendantPhone":null,"location":null,"demoMode":true}'
```

## PR
Title `[B06] Requests endpoints + activity log`.
