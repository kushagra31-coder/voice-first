# CONTRACT.md — API, Socket and Data Contract (source of truth)

> Owner: Adarsh. Backend and frontend both build against this file.
> TypeScript versions of every type below live in `packages/shared/src/` (zod schemas + inferred types). Import them; never redefine them.
> Changing anything here = PR by Adarsh only.

---

## 0. Basics

| Item | Value |
|---|---|
| API base URL (browser) | `http://localhost:4000` (env `NEXT_PUBLIC_API_URL`, baked at web build time) |
| All REST paths | start with `/api` |
| Socket.io URL | same as API base URL, default path `/socket.io` |
| CORS | API allows origin from env `CORS_ORIGIN` (default `http://localhost:3000`) |
| Ports | web `3000`, api `4000`, mongo `27017` |
| Time | all dates are ISO 8601 strings in JSON (`2026-11-29T10:15:00.000Z`) |
| IDs | Mongo ObjectId as string, field name `id` in JSON (never `_id`) |

### Error format (every non-2xx response)
```json
{ "error": { "code": "DUPLICATE_REQUEST", "message": "An open request with this slip number already exists" } }
```
Error codes: `VALIDATION_ERROR` (400), `NOT_FOUND` (404), `DUPLICATE_REQUEST` (409), `DUPLICATE_DONOR` (409), `INVALID_STATE` (409), `LOCATION_MISMATCH` (422), `INTERNAL` (500).

---

## 1. Enums

```ts
BloodGroup     = "A+" | "A-" | "B+" | "B-" | "AB+" | "AB-" | "O+" | "O-"
Component      = "whole_blood" | "platelets" | "plasma"
Language       = "hi" | "mr" | "gu" | "en"
RequestStatus  = "pending_verification" | "alerting" | "fulfilled" | "completed" | "rejected" | "cancelled"
Verification   = "pending" | "verified" | "rejected"
LocationCheck  = "matched" | "demo_bypass" | "manual"
AlertStatus    = "sent" | "accepted" | "declined" | "cancelled"
DonorProgress  = "none" | "arrived" | "donated"
LastDonated    = "never" | "lt3m" | "3to6m" | "gt6m"        // donor join form only
ActivityType   = "request_created" | "request_verified" | "request_rejected" | "alert_sent"
               | "call_placed" | "donor_accepted" | "donor_declined" | "request_fulfilled"
               | "donor_arrived" | "donor_donated" | "request_completed" | "request_cancelled"
               | "no_donors" | "donor_joined"
```

### Request status flow
```
pending_verification ──verify──> alerting ──(confirmedCount == units)──> fulfilled ──(all accepted donors donated OR staff closes)──> completed
        │                           │
        └──reject──> rejected       └──cancel──> cancelled   (cancel also allowed from pending_verification and fulfilled)
```
UI labels: pending_verification = "Waiting for slip check", alerting = "Alerting donors", fulfilled = "Donors confirmed", completed = "Done".

---

## 2. Database models (Mongoose, in `apps/api/src/models/`)

All schemas use `{ timestamps: true }` (adds `createdAt`, `updatedAt`).

### Hospital
| Field | Type | Notes |
|---|---|---|
| slug | string, unique, required | e.g. `my-hospital` (used in QR links `/?h=my-hospital`) |
| name | string, required | |
| city | string, required | `Indore` |
| address | string, required | |
| location | GeoJSON Point `{ type: "Point", coordinates: [lng, lat] }` | **2dsphere index** |
| bloodBankPhone | string | |
| backupContacts | `[{ name: string, phone: string, bloodGroup: BloodGroup }]` | blood bank's own fallback list |

### Donor
| Field | Type | Notes |
|---|---|---|
| name | string, required | |
| phone | string, required, unique | `+91XXXXXXXXXX` |
| bloodGroup | BloodGroup, required | index |
| location | GeoJSON Point | **2dsphere index** |
| lastDonatedAt | Date or null | null = never donated (eligible) |
| language | Language, default `hi` | |
| declinedUntil | Date or null | set to now + 24 h when donor says "Abhi nahi" |
| activeRequestId | ObjectId or null | set when donor accepts; cleared when request completed/cancelled |
| joinedVia | `"seed"` or `"join"` | |

### BloodRequest
| Field | Type | Notes |
|---|---|---|
| code | string, unique | `BR-` + 4 random digits, e.g. `BR-4821` |
| hospitalId | ObjectId → Hospital | index |
| bloodGroup | BloodGroup | |
| units | number 1–6 | |
| component | Component | |
| slipId | string, 4–6 digits | |
| transcript | string | the attendant's original spoken text |
| language | Language | |
| attendantPhone | string or null | collected by voice after confirmation (endpoint 21); never blocks dispatch; no login/OTP |
| status | RequestStatus | |
| verification | Verification | |
| locationCheck | LocationCheck | |
| funnel | `{ groupInCity: number, within5km: number, eligible: number, alerted: number }` | filled at dispatch |
| confirmedCount | number, default 0 | |
| closedAt | Date or null | |

### Alert
| Field | Type | Notes |
|---|---|---|
| requestId | ObjectId → BloodRequest | index |
| donorId | ObjectId → Donor | index |
| channel | `"whatsapp"` | |
| status | AlertStatus | starts `sent` |
| progress | DonorProgress | starts `none` |
| distanceKm | number (1 decimal) | from hospital |
| etaMinutes | number | `Math.round(distanceKm * 4 + 5)` |
| callPlacedAt | Date or null | simulated voice-call fallback time |
| respondedAt | Date or null | |
| simulated | boolean | true when no WhatsApp key is set |

### Activity
| Field | Type | Notes |
|---|---|---|
| hospitalId | ObjectId | index |
| requestId | ObjectId or null | index |
| type | ActivityType | |
| message | string | human-readable English line for the console log |
| meta | object | free-form (donorId, channel, etc.) |

---

## 3. DTOs (what the API returns)

### HospitalDTO
```json
{ "id": "...", "slug": "my-hospital", "name": "MY Hospital", "city": "Indore",
  "address": "M.G. Road, Indore", "location": { "lat": 22.7146, "lng": 75.8813 },
  "bloodBankPhone": "+910000000001", "mapsUrl": "https://maps.google.com/?q=22.7146,75.8813" }
```
`location` in DTOs is always `{ lat, lng }` (never GeoJSON).

### AlertSummaryDTO (inside RequestDTO)
```json
{ "id": "...", "donor": { "id": "...", "name": "Rahul Verma", "bloodGroup": "O-", "language": "hi" },
  "distanceKm": 1.2, "etaMinutes": 10, "status": "accepted", "progress": "none",
  "phone": "+919000000001", "phoneMasked": "+91 90•••••001",
  "channel": "whatsapp", "simulated": true, "callPlacedAt": null, "respondedAt": "2026-11-29T10:16:02.000Z" }
```
`phone` is the full number **only when `status` is `accepted`**, otherwise `null`. `phoneMasked` is always present.

### RequestDTO
```json
{ "id": "...", "code": "BR-4821",
  "hospital": { "id": "...", "slug": "my-hospital", "name": "MY Hospital" },
  "bloodGroup": "O-", "units": 2, "component": "whole_blood", "slipId": "4821",
  "transcript": "MY Hospital mein 2 unit O negative chahiye, accident case hai",
  "language": "hi", "attendantPhoneMasked": "+91 98•••••210",
  "status": "alerting", "verification": "verified", "locationCheck": "demo_bypass",
  "funnel": { "groupInCity": 5, "within5km": 4, "eligible": 3, "alerted": 3 },
  "confirmedCount": 1,
  "alerts": [ /* AlertSummaryDTO[], sorted by distanceKm asc */ ],
  "createdAt": "...", "updatedAt": "...", "closedAt": null }
```

### DonorAlertDTO (donor page `/donor/[alertId]`)
```json
{ "id": "...", "status": "sent", "progress": "none",
  "donor": { "name": "Rahul Verma", "language": "hi" },
  "request": { "code": "BR-4821", "bloodGroup": "O-", "units": 2, "component": "whole_blood", "status": "alerting" },
  "hospital": { "name": "MY Hospital", "address": "M.G. Road, Indore", "mapsUrl": "...", "bloodBankPhone": "+910000000001" },
  "distanceKm": 1.2, "etaMinutes": 10,
  "attendantPhone": null }
```
`attendantPhone` is filled **only after the donor accepted**: `request.attendantPhone` if the attendant gave one, otherwise the hospital's `bloodBankPhone` (fallback). Before acceptance it is `null`.

### DonorDTO (console donor list)
```json
{ "id": "...", "name": "Rahul Verma", "bloodGroup": "O-", "phoneMasked": "+91 90•••••001",
  "language": "hi", "lastDonatedAt": "2026-05-10T00:00:00.000Z",
  "eligible": true, "eligibleOn": null, "distanceKm": 1.2, "busy": false, "joinedVia": "seed" }
```
`eligible` = never donated or last donation ≥ 90 days ago. `eligibleOn` = date when they become eligible (null if eligible now). `distanceKm` only when `hospitalSlug` query is given, else null. `busy` = `activeRequestId != null`.

### ActivityDTO
```json
{ "id": "...", "type": "alert_sent", "message": "WhatsApp alert sent to Rahul Verma (simulated)",
  "requestId": "...", "requestCode": "BR-4821", "createdAt": "..." }
```

### StatsDTO
```json
{ "openRequests": 2, "pendingVerification": 0, "donorsOnTheWay": 1, "unitsCollectedToday": 3 }
```
open = status in (pending_verification, alerting, fulfilled). donorsOnTheWay = alerts accepted with progress `none`. unitsCollectedToday = alerts with progress `donated` updated since local midnight.

### ConfigDTO
```json
{ "demoMode": true, "autoVerify": true, "autoAccept": false, "callFallbackSeconds": 45,
  "integrations": { "whatsapp": "key not set", "voiceCall": "key not set", "sarvam": "key not set" } }
```
Each integration is `"live"` if its env keys are set, else `"key not set"`.

### Masking rule (in `packages/shared`: `maskPhone`)
`+919000000001` → `+91 90•••••001` (keep `+91`, first 2 digits, last 3 digits).

---

## 4. REST endpoints

| # | Method & path | Body / query | Success | Errors |
|---|---|---|---|---|
| 1 | `GET /api/health` | – | `200 { "ok": true, "db": "up" }` | – |
| 2 | `GET /api/config` | – | `200 ConfigDTO` | – |
| 3 | `GET /api/hospitals` | – | `200 HospitalDTO[]` | – |
| 4 | `GET /api/hospitals/nearest?lat=&lng=` | – | `200 { "hospital": HospitalDTO, "distanceM": 120 }` or `200 { "hospital": null, "distanceM": null }` if none within 500 m | 400 |
| 5 | `GET /api/hospitals/:slug` | – | `200 HospitalDTO` | 404 |
| 6 | `GET /api/hospitals/:slug/stats` | – | `200 StatsDTO` | 404 |
| 7 | `POST /api/requests` | CreateRequestBody | `201 RequestDTO` | 400, 404, 409 DUPLICATE_REQUEST, 422 LOCATION_MISMATCH |
| 8 | `GET /api/requests?hospitalSlug=` | – | `200 RequestDTO[]` newest first | 404 |
| 9 | `GET /api/requests/:id` | – | `200 RequestDTO` | 404 |
| 10 | `POST /api/requests/:id/verify` | – | `200 RequestDTO` (now `alerting`, dispatch started) | 409 INVALID_STATE |
| 11 | `POST /api/requests/:id/reject` | – | `200 RequestDTO` | 409 |
| 12 | `POST /api/requests/:id/cancel` | – | `200 RequestDTO` | 409 |
| 13 | `POST /api/requests/:id/close` | – | `200 RequestDTO` (`completed`) | 409 |
| 14 | `POST /api/alerts/:id/progress` | `{ "progress": "arrived" \| "donated" }` | `200 RequestDTO` | 400, 409 |
| 15 | `GET /api/alerts/:id` | – | `200 DonorAlertDTO` | 404 |
| 16 | `POST /api/alerts/:id/respond` | `{ "response": "yes" \| "no" }` | `200 DonorAlertDTO` | 409 INVALID_STATE if alert not `sent` |
| 17 | `GET /api/donors?hospitalSlug=&bloodGroup=` | – | `200 DonorDTO[]` (by distance if slug given) | – |
| 18 | `POST /api/donors` | JoinDonorBody | `201 { "donor": DonorDTO }` | 400, 409 DUPLICATE_DONOR |
| 19 | `GET /api/activity?hospitalSlug=&requestId=&limit=50` | – | `200 ActivityDTO[]` newest first | – |
| 20 | `POST /api/demo/reset` | – | `200 { "ok": true }` (drops all data, re-seeds) | – |
| 21 | `POST /api/requests/:id/attendant-phone` | `{ "attendantPhone": "+919800000210" }` | `200 RequestDTO` (also emits `alert:updated` for accepted alerts so donors see the number) | 400, 404, 409 if request is `completed`/`cancelled`/`rejected` |

### CreateRequestBody
```json
{ "hospitalSlug": "my-hospital", "bloodGroup": "O-", "units": 2, "component": "whole_blood",
  "slipId": "4821", "transcript": "...", "language": "hi",
  "attendantPhone": "+919800000210",
  "location": { "lat": 22.7146, "lng": 75.8813 },
  "demoMode": true }
```
- `attendantPhone` optional (null allowed). **Normally null at creation**: the attendant is asked for their number by voice *after* confirming, while donors are already being alerted, and the frontend sends it with endpoint 21. Alerts are **never** delayed waiting for it. `location` optional (null if GPS denied).
- Location check: `demoMode: true` → `demo_bypass`. Else if `location` is null → `manual`. Else distance to hospital ≤ 500 m → `matched`, otherwise **422 LOCATION_MISMATCH**.
- Duplicate: same hospital + same `slipId` with status in (pending_verification, alerting, fulfilled) → **409 DUPLICATE_REQUEST**.
- If env `AUTO_VERIFY` is true (default), the request is verified and dispatched immediately, so the 201 response already has `status: "alerting"`.

### JoinDonorBody
```json
{ "name": "Rahul Verma", "phone": "+919000000099", "bloodGroup": "B+", "lastDonated": "3to6m",
  "location": { "lat": 22.72, "lng": 75.88 }, "language": "hi" }
```
`lastDonated` → `lastDonatedAt`: never → null, lt3m → now − 45 days, 3to6m → now − 135 days, gt6m → now − 200 days.

---

## 5. Donor matching (exact rule)

A donor is alerted for a request only if **all** are true:
1. `donor.bloodGroup === request.bloodGroup` (exact match only)
2. within **5000 m** of the hospital
3. `lastDonatedAt` is null **or** ≤ now − 90 days
4. `activeRequestId` is null
5. `declinedUntil` is null **or** ≤ now

Funnel numbers: `groupInCity` = rule 1 only; `within5km` = rules 1+2; `eligible` = all 5; `alerted` = number of alerts created (= eligible).

---

## 6. Dispatch rules

1. On verify: compute funnel, create one Alert per eligible donor (`status: sent`), log `alert_sent` activity per donor, set request `status: alerting`.
2. If eligible = 0: log `no_donors` activity (console then highlights backup contacts). Request stays `alerting`.
3. After `CALL_FALLBACK_SECONDS` (default 45), every alert still `sent` gets `callPlacedAt = now` and a `call_placed` activity ("Voice call placed to … (simulated)").
4. Donor responds **yes**: alert `accepted`, `respondedAt`, donor `activeRequestId = request`, request `confirmedCount += 1`, activity `donor_accepted`. If `confirmedCount >= units` → request `fulfilled`, all other `sent` alerts → `cancelled`, activity `request_fulfilled` ("Requirement fulfilled — remaining donors notified").
5. Donor responds **no**: alert `declined`, donor `declinedUntil = now + 24h`, activity `donor_declined`.
6. Progress `arrived` / `donated` only allowed on `accepted` alerts. When every accepted alert is `donated` and request is `fulfilled` → request `completed`, `closedAt = now`, clear `activeRequestId` on those donors, activity `request_completed`.
7. Cancel / close: all `sent` alerts → `cancelled`; clear `activeRequestId` on accepted donors.
8. If env `DEMO_AUTO_ACCEPT=true`: after dispatch, each alert auto-responds `yes` after a random 8–20 s (only if still `sent`). Default `false`.

---

## 7. Socket.io events

Client → server:
| Event | Payload | Effect |
|---|---|---|
| `subscribe` | `{ "room": "request:<id>" }` or `"hospital:<slug>"` or `"alert:<id>"` | socket joins that room |
| `unsubscribe` | same | socket leaves room |

Server → client (emit **after** the DB write succeeds):
| Event | Payload | Sent to rooms |
|---|---|---|
| `request:updated` | full `RequestDTO` | `request:<id>` and `hospital:<slug>` |
| `alert:updated` | full `DonorAlertDTO` | `alert:<id>` |
| `activity:new` | `ActivityDTO` | `hospital:<slug>` and `request:<id>` (if any) |

Rule: **any** change to a request or its alerts → emit `request:updated` with the full fresh snapshot, plus `alert:updated` for each changed alert. Clients never patch partial data; they replace.

---

## 8. Environment variables (all have defaults; `.env` is optional)

| Var | Service | Default | Meaning |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | web (build arg) | `http://localhost:4000` | where the browser calls the API |
| `NEXT_PUBLIC_DEMO_MODE` | web (build arg) | `true` | shows demo badge, bypasses GPS radius |
| `PORT` | api | `4000` | |
| `MONGO_URL` | api | `mongodb://mongo:27017/blood` (`mongodb://localhost:27017/blood` outside Docker) | |
| `CORS_ORIGIN` | api | `http://localhost:3000` | comma-separated list allowed |
| `PUBLIC_WEB_URL` | api | `http://localhost:3000` | used to build donor alert links `/donor/<alertId>` |
| `AUTO_VERIFY` | api | `true` | skip manual slip check |
| `DEMO_AUTO_ACCEPT` | api | `false` | donors auto-accept |
| `CALL_FALLBACK_SECONDS` | api | `45` | |
| `SEED_ON_START` | api | `true` | seed if DB empty |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | api | empty | real WhatsApp (optional) |
| `EXOTEL_SID`, `EXOTEL_TOKEN`, `EXOTEL_CALLER_ID` | api | empty | real voice calls (optional) |
| `SARVAM_API_KEY` | api | empty | optional cloud STT/TTS upgrade |
