# B02 — Seed data + demo reset

**Branch:** `feat/B02-seed` · **Depends on:** B01

## Goal
Fill the database with 5 Indore hospitals and 15 donors **exactly as below**, so the demo gives the same result every time. Add `POST /api/demo/reset`.

## Files you may create/edit
- `apps/api/src/seed/data.ts`
- `apps/api/src/seed/run.ts` (fill `seedIfEmpty()` and `resetAndSeed()`)
- `apps/api/src/routes/demo.ts` (new)
- `apps/api/src/app.ts` — **only** add one line to mount the demo router
- `apps/api/tests/seed.test.ts`

## Do not touch
Anything else.

## Data

All phone numbers are fake. Coordinates are approximate (mock data).

### Hospitals
| slug | name | address | lat | lng | bloodBankPhone |
|---|---|---|---|---|---|
| my-hospital | MY Hospital | M.G. Road, Indore | 22.7146 | 75.8813 | +910000000001 |
| bombay-hospital | Bombay Hospital | Ring Road, Scheme No. 94, Indore | 22.7533 | 75.9049 | +910000000002 |
| chl-hospital | CHL Hospital | A.B. Road, LIG Square, Indore | 22.7368 | 75.8905 | +910000000003 |
| choithram-hospital | Choithram Hospital | Manik Bagh Road, Indore | 22.6930 | 75.8452 | +910000000004 |
| aurobindo-hospital | Sri Aurobindo Hospital | Indore-Ujjain Highway, Indore | 22.7946 | 75.8420 | +910000000005 |

All have `city: "Indore"`. Only **my-hospital** has backup contacts:
| name | phone | bloodGroup |
|---|---|---|
| Arjun (NSS, Holkar Science College) | +910000000101 | O- |
| Meera (Indore Blood Donors Club) | +910000000102 | O- |
| Sahil (Red Cross volunteer) | +910000000103 | B+ |

### Donors
Positions are **offsets from MY Hospital** in km. Use `offsetKm(MY_HOSPITAL_CENTER, northKm, eastKm)` from `lib/geo.ts` to get lat/lng, then `toPoint(lat, lng)`.
`lastDonatedDaysAgo: null` means never donated → `lastDonatedAt: null`. Otherwise `lastDonatedAt = now − days`.

| # | name | phone | group | northKm | eastKm | ≈ km | lastDonatedDaysAgo | language |
|---|---|---|---|---|---|---|---|---|
| 1 | Rahul Verma | +919000000001 | O- | 0.8 | 0.9 | 1.2 | 200 | hi |
| 2 | Priya Patil | +919000000002 | O- | -2.0 | 1.9 | 2.8 | 120 | mr |
| 3 | Imran Sheikh | +919000000003 | O- | 3.0 | -2.5 | 3.9 | 95 | hi |
| 4 | Neha Joshi | +919000000004 | O- | 1.0 | 1.1 | 1.5 | 40 | hi |
| 5 | Sneha Jain | +919000000005 | O- | 6.0 | 6.0 | 8.5 | 300 | gu |
| 6 | Amit Yadav | +919000000006 | B+ | 0.5 | -0.5 | 0.7 | 150 | hi |
| 7 | Kavita Sharma | +919000000007 | B+ | -1.5 | -1.0 | 1.8 | 30 | hi |
| 8 | Rohit Gupta | +919000000008 | B+ | 2.0 | 2.0 | 2.8 | null | en |
| 9 | Pooja Rathore | +919000000009 | A+ | -0.6 | 0.8 | 1.0 | 100 | hi |
| 10 | Sandeep Chauhan | +919000000010 | A+ | 4.0 | 0.5 | 4.0 | 180 | hi |
| 11 | Mohit Solanki | +919000000011 | O+ | 1.2 | -0.4 | 1.3 | 365 | gu |
| 12 | Anjali Desai | +919000000012 | O+ | -3.0 | -3.0 | 4.2 | 92 | gu |
| 13 | Farhan Qureshi | +919000000013 | AB+ | 0.3 | 1.5 | 1.5 | null | hi |
| 14 | Ritu Malviya | +919000000014 | A- | -2.2 | 0.4 | 2.2 | 210 | mr |
| 15 | Vivek Tiwari | +919000000015 | B- | 2.5 | -1.0 | 2.7 | 130 | en |

All donors: `joinedVia: "seed"`, `declinedUntil: null`, `activeRequestId: null`.

**Why this matters:** for MY Hospital + O− → 5 O− in city, 4 within 5 km (Sneha is 8.5 km), 3 eligible (Neha donated 40 days ago), 3 alerted. Don't change it.

## `seed/data.ts` shape
```ts
export const MY_HOSPITAL_CENTER = { lat: 22.7146, lng: 75.8813 };
export const hospitalSeeds = [ { slug, name, city: "Indore", address, lat, lng, bloodBankPhone, backupContacts: [...] }, ... ];
export const donorSeeds = [ { name, phone, bloodGroup, northKm, eastKm, lastDonatedDaysAgo, language }, ... ];
```

## `seed/run.ts`
```ts
export async function resetAndSeed(now = new Date()): Promise<void>
// 1. deleteMany({}) on Activity, Alert, BloodRequest, Donor, Hospital
// 2. insert hospitals (convert lat/lng → toPoint)
// 3. insert donors (offsetKm → toPoint; days → Date)
// 4. await Promise.all([Hospital.syncIndexes(), Donor.syncIndexes(), ...all models])
export async function seedIfEmpty(): Promise<void>
// if config.seedOnStart && (await Hospital.countDocuments()) === 0 → resetAndSeed()
```
`index.ts` already calls `seedIfEmpty()` on boot.

## `routes/demo.ts`
`POST /api/demo/reset` → `await resetAndSeed()` → `200 { "ok": true }`.
Mount in `app.ts`: `app.use("/api/demo", demoRouter);`

## Test (`tests/seed.test.ts`)
1. After `resetAndSeed()`: 5 hospitals, 15 donors.
2. Donor "Sneha Jain" is more than 5000 m from MY Hospital (`distanceM` from `lib/geo.ts`); "Rahul Verma" is less than 1500 m.
3. Donor "Rohit Gupta" has `lastDonatedAt === null`.
4. Running `resetAndSeed()` twice still gives 15 donors (no duplicates).

## Verify
```bash
npm run typecheck -w apps/api
npm test -w apps/api
docker compose up --build -d
curl -s -X POST http://localhost:4000/api/demo/reset
# expected: {"ok":true}
```
Paste output in PR.

## PR
Title `[B02] Seed data + demo reset`.
