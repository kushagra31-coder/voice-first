import { Router } from "express";
import { asyncHandler, HttpError } from "../lib/errors";
import { Hospital } from "../models/Hospital";
import { toHospitalDTO } from "../services/dto";
import { getHospitalStats } from "../services/stats";

export const hospitalsRouter = Router();

/** GET /api/hospitals — endpoint 3. */
hospitalsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const hospitals = await Hospital.find().sort({ name: 1 });
    res.json(hospitals.map(toHospitalDTO));
  }),
);

/** GET /api/hospitals/nearest?lat=&lng= — endpoint 4. Registered before /:slug. */
hospitalsRouter.get(
  "/nearest",
  asyncHandler(async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (
      req.query.lat === undefined ||
      req.query.lng === undefined ||
      Number.isNaN(lat) ||
      Number.isNaN(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      throw new HttpError(400, "VALIDATION_ERROR", "lat and lng query params must be valid coordinates");
    }
    const [hit] = await Hospital.aggregate<Record<string, unknown> & { distanceM: number }>([
      {
        $geoNear: {
          near: { type: "Point", coordinates: [lng, lat] },
          distanceField: "distanceM",
          maxDistance: 500,
          spherical: true,
        },
      },
      { $limit: 1 },
    ]);
    if (!hit) {
      res.json({ hospital: null, distanceM: null });
      return;
    }
    res.json({ hospital: toHospitalDTO(Hospital.hydrate(hit)), distanceM: Math.round(hit.distanceM) });
  }),
);

/** GET /api/hospitals/:slug/stats — endpoint 6. */
hospitalsRouter.get(
  "/:slug/stats",
  asyncHandler(async (req, res) => {
    const hospital = await Hospital.findOne({ slug: req.params.slug });
    if (!hospital) throw new HttpError(404, "NOT_FOUND", "Hospital not found");
    res.json(await getHospitalStats(hospital._id));
  }),
);

/** GET /api/hospitals/:slug — endpoint 5. */
hospitalsRouter.get(
  "/:slug",
  asyncHandler(async (req, res) => {
    const hospital = await Hospital.findOne({ slug: req.params.slug });
    if (!hospital) throw new HttpError(404, "NOT_FOUND", "Hospital not found");
    res.json(toHospitalDTO(hospital));
  }),
);
