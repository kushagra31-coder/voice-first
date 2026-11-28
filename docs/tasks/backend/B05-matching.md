# B05 — Donor matching service

**Branch:** `feat/B05-matching` · **Depends on:** B04

## Goal
One function that returns the funnel numbers and the list of eligible donors for a request, using the exact rules in `docs/CONTRACT.md` §5.

## Files you may create/edit
- `apps/api/src/services/matching.ts` (new)
- `apps/api/tests/matching.test.ts`

## Function
```ts
import type { BloodGroup } from "@app/shared";

export type Funnel = { groupInCity: number; within5km: number; eligible: number; alerted: number };
export type Match = { donor: DonorDoc; distanceM: number };

export const MATCH_RADIUS_M = 5000;

export async function findEligibleDonors(
  hospital: HospitalDoc,
  bloodGroup: BloodGroup,
  now = new Date(),
): Promise<{ funnel: Funnel; matches: Match[] }>
```

## Exact queries

```ts
const DAY = 24 * 60 * 60 * 1000;
const cutoff = new Date(now.getTime() - 90 * DAY);

const eligibleFilter = {
  bloodGroup,
  activeRequestId: null,
  $and: [
    { $or: [{ lastDonatedAt: null }, { lastDonatedAt: { $lte: cutoff } }] },
    { $or: [{ declinedUntil: null }, { declinedUntil: { $lte: now } }] },
  ],
};

// 1. groupInCity
const groupInCity = await Donor.countDocuments({ bloodGroup });

// 2. within5km
const [within] = await Donor.aggregate([
  { $geoNear: { near: hospital.location, distanceField: "distanceM",
                maxDistance: MATCH_RADIUS_M, spherical: true, query: { bloodGroup } } },
  { $count: "n" },
]);
const within5km = within?.n ?? 0;

// 3. eligible list, nearest first
const rows = await Donor.aggregate([
  { $geoNear: { near: hospital.location, distanceField: "distanceM",
                maxDistance: MATCH_RADIUS_M, spherical: true, query: eligibleFilter } },
]);
const matches = rows.map((r) => ({ donor: Donor.hydrate(r), distanceM: r.distanceM }));

return { funnel: { groupInCity, within5km, eligible: matches.length, alerted: 0 }, matches };
```
(`alerted` is filled by dispatch in B07.)

Note: `hospital.location` is already a GeoJSON Point — pass it as `near` directly (convert to a plain object with `{ type: "Point", coordinates: [...] }` if TypeScript complains).

## Test (`tests/matching.test.ts`)
`resetAndSeed(now)` with a fixed `now`, load MY Hospital.
1. O− → funnel `{ groupInCity: 5, within5km: 4, eligible: 3, alerted: 0 }`, matches in order Rahul Verma, Priya Patil, Imran Sheikh.
2. Set Rahul's `activeRequestId` to any ObjectId → O− eligible becomes 2.
3. Set Priya's `declinedUntil` to now + 1 h → she is excluded; set it to now − 1 h → included.
4. B+ → eligible 2 (Amit, Rohit; Kavita donated 30 days ago).
5. AB− → funnel all zeros, matches `[]`.

## Verify
```bash
npm run typecheck -w apps/api && npm test -w apps/api
```

## PR
Title `[B05] Donor matching service`.
