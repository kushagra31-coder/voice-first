# B01 — Mongoose models + indexes

**Branch:** `feat/B01-models` · **Depends on:** B00

## Goal
Create the 5 Mongoose models exactly as in `docs/CONTRACT.md` §2.

## Files you may create/edit
- `apps/api/src/models/Hospital.ts`
- `apps/api/src/models/Donor.ts`
- `apps/api/src/models/BloodRequest.ts`
- `apps/api/src/models/Alert.ts`
- `apps/api/src/models/Activity.ts`
- `apps/api/src/models/index.ts` (re-export all)
- `apps/api/tests/models.test.ts`

## Do not touch
Anything else. Especially `apps/web/**`, `packages/shared/**`, Docker files, `.github/**`.

## Rules
- Import enum arrays from `@app/shared`: `BLOOD_GROUPS`, `COMPONENTS`, `LANGUAGES`, `REQUEST_STATUSES`, `VERIFICATIONS`, `LOCATION_CHECKS`, `ALERT_STATUSES`, `DONOR_PROGRESS`, `ACTIVITY_TYPES`. Use them in `enum:` validators.
- Every schema: `{ timestamps: true }`.
- Export both the model and the document type.

## Shape to follow (Hospital as the example — do the others the same way)

```ts
import { Schema, model, type InferSchemaType, type HydratedDocument } from "mongoose";
import { BLOOD_GROUPS } from "@app/shared";

const PointSchema = new Schema(
  { type: { type: String, enum: ["Point"], required: true, default: "Point" },
    coordinates: { type: [Number], required: true } }, // [lng, lat]
  { _id: false }
);

const HospitalSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    city: { type: String, required: true },
    address: { type: String, required: true },
    location: { type: PointSchema, required: true },
    bloodBankPhone: { type: String, default: "" },
    backupContacts: [{ _id: false, name: String, phone: String, bloodGroup: { type: String, enum: BLOOD_GROUPS } }],
  },
  { timestamps: true }
);
HospitalSchema.index({ location: "2dsphere" });

export type HospitalAttrs = InferSchemaType<typeof HospitalSchema>;
export type HospitalDoc = HydratedDocument<HospitalAttrs>;
export const Hospital = model("Hospital", HospitalSchema);
```
Put `PointSchema` in `models/point.ts` and import it in Hospital and Donor.

## Fields (copy exactly from CONTRACT §2)

**Donor:** name (req), phone (req, unique), bloodGroup (req, enum, index), location (PointSchema, req) + `2dsphere` index, lastDonatedAt (Date, default null), language (enum LANGUAGES, default "hi"), declinedUntil (Date, default null), activeRequestId (ObjectId ref "BloodRequest", default null), joinedVia (enum ["seed","join"], default "seed").

**BloodRequest:** code (req, unique), hospitalId (ObjectId ref "Hospital", req, index), bloodGroup (enum, req), units (Number, min 1, max 6, req), component (enum COMPONENTS, req), slipId (String, req, match `/^\d{4,6}$/`), transcript (String, default ""), language (enum, default "hi"), attendantPhone (String, default null), status (enum REQUEST_STATUSES, default "pending_verification"), verification (enum VERIFICATIONS, default "pending"), locationCheck (enum LOCATION_CHECKS, req), funnel (`{ groupInCity: Number, within5km: Number, eligible: Number, alerted: Number }`, all default 0, `_id: false`), confirmedCount (Number, default 0), closedAt (Date, default null).
Index: `{ hospitalId: 1, slipId: 1, status: 1 }`.

**Alert:** requestId (ObjectId ref "BloodRequest", req, index), donorId (ObjectId ref "Donor", req, index), channel (enum ["whatsapp"], default "whatsapp"), status (enum ALERT_STATUSES, default "sent"), progress (enum DONOR_PROGRESS, default "none"), distanceKm (Number, req), etaMinutes (Number, req), callPlacedAt (Date, default null), respondedAt (Date, default null), simulated (Boolean, default true).
Index: `{ requestId: 1, donorId: 1 }` unique.

**Activity:** hospitalId (ObjectId ref "Hospital", req, index), requestId (ObjectId ref "BloodRequest", default null, index), type (enum ACTIVITY_TYPES, req), message (String, req), meta (Schema.Types.Mixed, default {}).

## Test (`apps/api/tests/models.test.ts`)
Use `startTestDb()` / `stopTestDb()` from `tests/helpers/db.ts` in `beforeAll` / `afterAll`. Tests:
1. Creating a Hospital with valid fields saves.
2. Creating a Donor with `bloodGroup: "X+"` throws a validation error.
3. Creating a BloodRequest with `slipId: "12"` throws a validation error.
4. `Donor.syncIndexes()` then `Donor.collection.indexes()` includes a `2dsphere` index on `location`.

## Verify
```bash
npm run typecheck -w apps/api
npm test -w apps/api
```
Both must pass. Paste output in PR.

## PR
Title `[B01] Mongoose models + indexes`.
