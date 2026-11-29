import { Router } from "express";
import { Types } from "mongoose";
import { BLOOD_GROUPS, JoinDonorBodySchema, type BloodGroup } from "@app/shared";
import { asyncHandler, HttpError } from "../lib/errors";
import { toPoint } from "../lib/geo";
import { Donor } from "../models/Donor";
import { Hospital } from "../models/Hospital";
import { logActivity } from "../services/activity";
import { toDonorDTO } from "../services/dto";
import { lastDonatedToDate } from "../services/eligibility";

export const donorsRouter = Router();

/** GET /api/donors?hospitalSlug=&bloodGroup= — endpoint 17. */
donorsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const bloodGroup = typeof req.query.bloodGroup === "string" ? req.query.bloodGroup : undefined;
    if (bloodGroup !== undefined && !(BLOOD_GROUPS as readonly string[]).includes(bloodGroup)) {
      throw new HttpError(400, "VALIDATION_ERROR", `Unknown blood group: ${bloodGroup}`);
    }
    const hospitalSlug = typeof req.query.hospitalSlug === "string" ? req.query.hospitalSlug : undefined;

    let hospital = undefined;
    if (hospitalSlug) {
      hospital = (await Hospital.findOne({ slug: hospitalSlug })) ?? undefined;
      if (!hospital) throw new HttpError(404, "NOT_FOUND", "Hospital not found");
    }

    const query = Donor.find(bloodGroup ? { bloodGroup: bloodGroup as BloodGroup } : {});
    if (!hospital) query.sort({ name: 1 });
    const donors = await query;

    const dtos = donors.map((d) => toDonorDTO(d, { hospital }));
    if (hospital) dtos.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
    res.json(dtos);
  }),
);

/** POST /api/donors — endpoint 18 (donor join form). */
donorsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const parsed = JoinDonorBodySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, "VALIDATION_ERROR", parsed.error.issues[0]!.message);
    }
    const body = parsed.data;

    if (await Donor.exists({ phone: body.phone })) {
      throw new HttpError(409, "DUPLICATE_DONOR", "A donor with this phone number already exists");
    }

    const donor = await Donor.create({
      name: body.name,
      phone: body.phone,
      bloodGroup: body.bloodGroup,
      location: toPoint(body.location.lat, body.location.lng),
      lastDonatedAt: lastDonatedToDate(body.lastDonated),
      language: body.language,
      joinedVia: "join",
    });

    // Log donor_joined against the nearest hospital (the console is per-hospital).
    const [nearest] = await Hospital.aggregate<{ _id: Types.ObjectId }>([
      {
        $geoNear: {
          near: { type: "Point", coordinates: [body.location.lng, body.location.lat] },
          distanceField: "distanceM",
          spherical: true,
        },
      },
      { $limit: 1 },
    ]);
    const logHospitalId = nearest?._id ?? (await Hospital.findOne().sort({ name: 1 }))?._id;
    if (logHospitalId) {
      await logActivity({
        hospitalId: logHospitalId,
        requestId: null,
        type: "donor_joined",
        message: `${donor.name} (${donor.bloodGroup}) joined as a donor`,
        meta: { donorId: donor._id.toString() },
      });
    }

    res.status(201).json({ donor: toDonorDTO(donor, {}) });
  }),
);
