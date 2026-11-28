# B07 — Dispatch: alerts, simulated WhatsApp, call fallback, respond, auto-close

**Branch:** `feat/B07-dispatch` · **Depends on:** B06

## Goal
Implement `docs/CONTRACT.md` §6 rules 1–5 and 8, plus endpoints 15 and 16.

## Files you may create/edit
- `apps/api/src/services/dispatch.ts` (replace the placeholder)
- `apps/api/src/services/notify.ts` (new)
- `apps/api/src/services/dto.ts` — add `toDonorAlertDTO`
- `apps/api/src/routes/alerts.ts` (new)
- `apps/api/src/app.ts` — only mount the router
- `apps/api/src/routes/requests.ts`, `apps/api/src/services/requests.ts` — only for endpoint 21
- `apps/api/tests/dispatch.test.ts`

## `services/notify.ts` (simulation only — no real HTTP calls)
```ts
export function whatsappEnabled() { return Boolean(config.whatsappToken && config.whatsappPhoneNumberId); }
export function voiceCallEnabled() { return Boolean(config.exotelSid && config.exotelToken); }

export async function sendWhatsAppAlert(donor: DonorDoc, text: string): Promise<{ simulated: boolean }> {
  // Real sending is out of scope for the prototype. Always simulate; log to console.
  console.log(`[whatsapp:${whatsappEnabled() ? "live-not-implemented" : "simulated"}] → ${donor.name}: ${text}`);
  return { simulated: true };
}
export async function placeVoiceCall(donor: DonorDoc, text: string): Promise<{ simulated: boolean }> { /* same pattern */ }
```
Message text (English is fine here; the donor page localizes):
`Urgent: ${units} units ${bloodGroup} needed at ${hospital.name}, Indore (${distanceKm} km from you). Slip verified. Reply on: ${link}`
where `link = ${config.publicWebUrl}/donor/${alert.id}` (`config.publicWebUrl` exists from S0, default `http://localhost:3000`).

## `services/dispatch.ts`

```ts
const callTimers = new Map<string, NodeJS.Timeout>();   // key = alertId
const acceptTimers = new Map<string, NodeJS.Timeout>(); // key = alertId (demo auto-accept)

export async function dispatchRequest(requestId: Types.ObjectId): Promise<void>
export async function respondToAlert(alertId: string, response: "yes" | "no"): Promise<DonorAlertDTO>
export function clearTimersForRequest(alertIds: string[]): void
```

### `dispatchRequest`
1. Load request + hospital. `const { funnel, matches } = await findEligibleDonors(hospital, request.bloodGroup)`.
2. For each match:
   - `distanceKm = Math.round(distanceM / 100) / 10`, `etaMinutes = etaMinutes(distanceKm)` (from `@app/shared`)
   - `Alert.create({ requestId, donorId, distanceKm, etaMinutes, status: "sent", simulated: true })`
   - `await sendWhatsAppAlert(donor, text)`
   - `logActivity("alert_sent", "WhatsApp alert sent to Rahul Verma (simulated)")`
   - schedule call fallback: `setTimeout(callFallback, config.callFallbackSeconds * 1000)` stored in `callTimers`
   - if `config.demoAutoAccept`: `setTimeout(() => respondToAlert(id, "yes").catch(() => {}), random 8000–20000 ms)` stored in `acceptTimers`
3. Save `request.funnel = { ...funnel, alerted: matches.length }`.
4. If `matches.length === 0` → `logActivity("no_donors", "No eligible O- donors within 5 km — use backup contacts")`.
5. Emit `request:updated` (via `emitRequestUpdated(await toRequestDTO(id))`).

### `callFallback(alertId)`
If alert still `sent` → set `callPlacedAt = now`, `placeVoiceCall(...)`, `logActivity("call_placed", "Voice call placed to Rahul Verma (simulated)")`, emit request + alert updates. Otherwise do nothing.

### `respondToAlert(alertId, response)`
- Alert not found → 404. Alert `status !== "sent"` → 409 `INVALID_STATE` ("This alert is no longer active").
- Clear its timers.
- **yes:**
  1. Alert `status: "accepted"`, `respondedAt: now`.
  2. Donor `activeRequestId = request._id`.
  3. Request `confirmedCount += 1` — use atomic `$inc` with `findOneAndUpdate(..., { new: true })` so two donors accepting at the same time count correctly.
  4. `logActivity("donor_accepted", "Rahul Verma accepted — ETA 10 min")`.
  5. If `confirmedCount >= units` and status is `alerting`:
     - request `status: "fulfilled"`
     - every other alert still `sent` → `status: "cancelled"`, clear their timers, emit `alert:updated` for each
     - `logActivity("request_fulfilled", "Requirement fulfilled — remaining donors notified")`
- **no:** alert `declined`, `respondedAt: now`, donor `declinedUntil = now + 24h`, `logActivity("donor_declined", ...)`.
- If the request is **not** `alerting` (already fulfilled/cancelled/completed) when a `sent` alert responds → set that alert `cancelled` and throw 409.
- Emit `request:updated` and `alert:updated`. Return `toDonorAlertDTO(alertId)`.

## `toDonorAlertDTO(alertId)` (add to `dto.ts`)
Exactly `DonorAlertDTO` from CONTRACT §3. `attendantPhone`: if alert `status === "accepted"` → `request.attendantPhone ?? hospital.bloodBankPhone`; otherwise `null`.

## Attendant phone (endpoint 21) — add to `routes/requests.ts` and `services/requests.ts`
`POST /api/requests/:id/attendant-phone` body validated with `AttendantPhoneBodySchema` from `@app/shared` (`{ attendantPhone: string }`, Indian mobile `+91` + 10 digits).
- 404 if request missing; 409 `INVALID_STATE` if status is `completed`, `cancelled` or `rejected`.
- Save `attendantPhone`, emit `request:updated`, and emit `alert:updated` for every **accepted** alert of this request (so donors who already accepted now see the number).
- Return `RequestDTO`.
(You may edit `routes/requests.ts` and `services/requests.ts` for this.)

## Routes (`routes/alerts.ts`)
- `GET /api/alerts/:id` → `DonorAlertDTO` (404 if invalid/missing)
- `POST /api/alerts/:id/respond` body `{ response: "yes" | "no" }` validated with `RespondBodySchema` → `respondToAlert`
Mount: `app.use("/api/alerts", alertsRouter);`

## Test (`tests/dispatch.test.ts`)
Seeded DB, `autoVerify: true`, `callFallbackSeconds: 1`, `demoAutoAccept: false`. Use real timers with a short wait, or `vi.useFakeTimers()`.
1. Create O− 2-unit request at my-hospital → 3 alerts, all `sent`, funnel `{5,4,3,3}`.
2. After fallback time → all 3 alerts have `callPlacedAt` set; `call_placed` activities = 3.
3. Accept alert 1 → request `confirmedCount: 1`, status `alerting`; `GET /api/alerts/:id` shows the hospital `bloodBankPhone` as `attendantPhone` (none given yet). Then `POST /api/requests/:id/attendant-phone` with `+919800000210` → the same alert now shows `+919800000210`.
4. Accept alert 2 → request `fulfilled`, alert 3 `cancelled`.
5. Respond to alert 3 → 409.
6. Decline flow on a new B+ request → donor's `declinedUntil` ≈ now + 24 h.
7. AB− request → 0 alerts, `no_donors` activity exists.

## Verify
```bash
npm run typecheck -w apps/api && npm test -w apps/api
curl -s -X POST http://localhost:4000/api/demo/reset
curl -s -X POST http://localhost:4000/api/requests -H "Content-Type: application/json" \
  -d '{"hospitalSlug":"my-hospital","bloodGroup":"O-","units":2,"component":"whole_blood","slipId":"4821","transcript":"test","language":"hi","attendantPhone":"+919800000210","location":null,"demoMode":true}'
# copy an alert id from the response, then:
curl -s -X POST http://localhost:4000/api/alerts/<ALERT_ID>/respond -H "Content-Type: application/json" -d '{"response":"yes"}'
```

## PR
Title `[B07] Dispatch + donor responses`.
