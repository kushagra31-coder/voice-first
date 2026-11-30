import { Router } from "express";
import { config } from "../config";
import { asyncHandler, HttpError } from "../lib/errors";
import { resetAndSeed } from "../seed/run";

export const demoRouter = Router();

/** POST /api/demo/reset — drop all data and re-seed (endpoint 20). */
demoRouter.post(
  "/reset",
  asyncHandler(async (_req, res) => {
    if (!config.demoMode) {
      throw new HttpError(403, "INVALID_STATE", "Demo reset is disabled");
    }
    await resetAndSeed();
    res.json({ ok: true });
  }),
);
