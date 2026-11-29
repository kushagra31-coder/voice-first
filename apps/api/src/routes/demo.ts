import { Router } from "express";
import { asyncHandler } from "../lib/errors";
import { resetAndSeed } from "../seed/run";

export const demoRouter = Router();

/** POST /api/demo/reset — drop all data and re-seed (endpoint 20). */
demoRouter.post(
  "/reset",
  asyncHandler(async (_req, res) => {
    await resetAndSeed();
    res.json({ ok: true });
  }),
);
