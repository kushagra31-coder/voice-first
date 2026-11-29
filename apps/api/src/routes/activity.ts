import { Router } from "express";
import { Types } from "mongoose";
import { asyncHandler, HttpError } from "../lib/errors";
import { Activity } from "../models/Activity";
import { Hospital } from "../models/Hospital";
import { toActivityDTO } from "../services/dto";

export const activityRouter = Router();

/** GET /api/activity?hospitalSlug=&requestId=&limit=50 — endpoint 19, newest first. */
activityRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const slug = typeof req.query.hospitalSlug === "string" ? req.query.hospitalSlug : undefined;
    if (!slug) throw new HttpError(400, "VALIDATION_ERROR", "hospitalSlug query is required");
    const hospital = await Hospital.findOne({ slug });
    if (!hospital) throw new HttpError(404, "NOT_FOUND", "Hospital not found");

    const requestId = typeof req.query.requestId === "string" ? req.query.requestId : undefined;
    if (requestId !== undefined && !Types.ObjectId.isValid(requestId)) {
      throw new HttpError(400, "VALIDATION_ERROR", "requestId must be an ObjectId");
    }

    const rawLimit = Number(req.query.limit);
    const limit = Number.isNaN(rawLimit) || rawLimit <= 0 ? 50 : Math.min(Math.floor(rawLimit), 200);

    const rows = await Activity.find({
      hospitalId: hospital._id,
      ...(requestId ? { requestId: new Types.ObjectId(requestId) } : {}),
    })
      .sort({ createdAt: -1 })
      .limit(limit);

    res.json(await Promise.all(rows.map((row) => toActivityDTO(row))));
  }),
);
