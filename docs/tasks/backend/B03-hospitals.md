# B03 — Hospitals routes + DTO mapper

**Branch:** `feat/B03-hospitals` · **Depends on:** B02

## Goal
Endpoints 3, 4, 5 from `docs/CONTRACT.md` §4. (Endpoint 6 `stats` is B09.)

## Files you may create/edit
- `apps/api/src/services/dto.ts` (new — add `toHospitalDTO`; later tasks add more mappers here)
- `apps/api/src/routes/hospitals.ts` (new)
- `apps/api/src/app.ts` — only mount the router
- `apps/api/tests/hospitals.test.ts`

## `services/dto.ts`
```ts
import type { HospitalDTO } from "@app/shared";
import { fromPoint } from "../lib/geo";
export function toHospitalDTO(h: HospitalDoc): HospitalDTO {
  const { lat, lng } = fromPoint(h.location);
  return {
    id: h._id.toString(), slug: h.slug, name: h.name, city: h.city, address: h.address,
    location: { lat, lng }, bloodBankPhone: h.bloodBankPhone,
    mapsUrl: `https://maps.google.com/?q=${lat},${lng}`,
  };
}
```

## Endpoints

### `GET /api/hospitals`
All hospitals sorted by name → `HospitalDTO[]`.

### `GET /api/hospitals/nearest?lat=..&lng=..`
- `lat`, `lng` required, must parse to numbers in range (lat −90..90, lng −180..180), else 400 `VALIDATION_ERROR`.
- Query (exact):
  ```ts
  const [hit] = await Hospital.aggregate([
    { $geoNear: {
        near: { type: "Point", coordinates: [lng, lat] },
        distanceField: "distanceM", maxDistance: 500, spherical: true } },
    { $limit: 1 },
  ]);
  ```
- Found → `{ hospital: toHospitalDTO(Hospital.hydrate(hit)), distanceM: Math.round(hit.distanceM) }`
- None → `{ hospital: null, distanceM: null }`

**Route order matters:** register `/nearest` **before** `/:slug`.

### `GET /api/hospitals/:slug`
→ `HospitalDTO` or 404 `NOT_FOUND`.

Mount: `app.use("/api/hospitals", hospitalsRouter);`

## Test (`tests/hospitals.test.ts`)
Use `supertest` against `createApp()` (exported from `app.ts`) with the test DB seeded via `resetAndSeed()`.
1. `GET /api/hospitals` → 200, length 5, every item has `id`, `slug`, `location.lat`, `mapsUrl`, and **no `_id`**.
2. `GET /api/hospitals/nearest?lat=22.7146&lng=75.8813` → `hospital.slug === "my-hospital"`, `distanceM < 50`.
3. `GET /api/hospitals/nearest?lat=23.5&lng=77.0` → `hospital === null`.
4. `GET /api/hospitals/nearest?lat=abc&lng=1` → 400, body `error.code === "VALIDATION_ERROR"`.
5. `GET /api/hospitals/nope` → 404, `error.code === "NOT_FOUND"`.

## Verify
```bash
npm run typecheck -w apps/api && npm test -w apps/api
curl -s "http://localhost:4000/api/hospitals/nearest?lat=22.7146&lng=75.8813"
# expected: {"hospital":{"id":"...","slug":"my-hospital",...},"distanceM":0}
curl -s http://localhost:4000/api/hospitals/my-hospital
```

## PR
Title `[B03] Hospitals routes`.
