# B04 — Donors routes (list + join)

**Branch:** `feat/B04-donors` · **Depends on:** B03

## Goal
Endpoints 17 and 18 from `docs/CONTRACT.md` §4.

## Files you may create/edit
- `apps/api/src/services/eligibility.ts` (new)
- `apps/api/src/services/dto.ts` — add `toDonorDTO`
- `apps/api/src/routes/donors.ts` (new)
- `apps/api/src/app.ts` — only mount the router
- `apps/api/tests/donors.test.ts`

## `services/eligibility.ts`
```ts
export const DONATION_GAP_DAYS = 90;
const DAY = 24 * 60 * 60 * 1000;

export function isEligible(lastDonatedAt: Date | null, now = new Date()): boolean {
  return lastDonatedAt === null || now.getTime() - lastDonatedAt.getTime() >= DONATION_GAP_DAYS * DAY;
}
export function eligibleOn(lastDonatedAt: Date | null, now = new Date()): Date | null {
  if (isEligible(lastDonatedAt, now)) return null;
  return new Date(lastDonatedAt!.getTime() + DONATION_GAP_DAYS * DAY);
}
export function lastDonatedToDate(v: "never" | "lt3m" | "3to6m" | "gt6m", now = new Date()): Date | null {
  const days = { never: null, lt3m: 45, "3to6m": 135, gt6m: 200 }[v];
  return days === null ? null : new Date(now.getTime() - days * DAY);
}
```

## `toDonorDTO(donor, opts: { hospital?: HospitalDoc; now?: Date })` in `dto.ts`
Return exactly `DonorDTO` from CONTRACT §3:
- `phoneMasked: maskPhone(donor.phone)` (import `maskPhone` from `@app/shared`)
- `eligible: isEligible(...)`, `eligibleOn: eligibleOn(...)?.toISOString() ?? null`
- `distanceKm`: if `opts.hospital` given → `Math.round(distanceM(hospitalLatLng, donorLatLng) / 100) / 10`, else `null`
- `busy: donor.activeRequestId != null`
- `lastDonatedAt`: ISO string or null
- **never** include the full `phone`.

## Endpoints

### `GET /api/donors?hospitalSlug=&bloodGroup=`
- Both optional. `bloodGroup` must be one of `BLOOD_GROUPS` if present (note: `+` in a URL must be encoded `%2B`), else 400.
- `hospitalSlug` unknown → 404.
- Filter by `bloodGroup` if given. If `hospitalSlug` given, sort by `distanceKm` ascending; else sort by `name`.

### `POST /api/donors`
- Validate with `JoinDonorBodySchema` from `@app/shared` → 400 on failure.
- If a donor with the same `phone` exists → 409 `DUPLICATE_DONOR`.
- Create with `lastDonatedAt: lastDonatedToDate(body.lastDonated)`, `location: toPoint(lat, lng)`, `joinedVia: "join"`.
- Log nothing yet (activity logging comes in B06 — leave a `// TODO(B06): log donor_joined` comment).
- Respond `201 { "donor": DonorDTO }`.

Mount: `app.use("/api/donors", donorsRouter);`

## Test (`tests/donors.test.ts`)
1. `GET /api/donors` → 15 items, none has a `phone` field.
2. `GET /api/donors?bloodGroup=O-&hospitalSlug=my-hospital` → 5 items, first is "Rahul Verma", "Neha Joshi" has `eligible: false` and a non-null `eligibleOn`.
3. `POST /api/donors` valid body → 201, `donor.joinedVia === "join"`, `eligible === true` for `lastDonated: "gt6m"`.
4. Same phone again → 409 `DUPLICATE_DONOR`.
5. Body with `bloodGroup: "Z"` → 400.
6. Unit tests for `isEligible`: null → true; 89 days ago → false; 90 days ago → true.

## Verify
```bash
npm run typecheck -w apps/api && npm test -w apps/api
curl -s "http://localhost:4000/api/donors?bloodGroup=O-&hospitalSlug=my-hospital"
curl -s -X POST http://localhost:4000/api/donors -H "Content-Type: application/json" \
  -d '{"name":"Test Donor","phone":"+919000000099","bloodGroup":"B+","lastDonated":"gt6m","location":{"lat":22.72,"lng":75.88},"language":"hi"}'
```

## PR
Title `[B04] Donors routes`.
