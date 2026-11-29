import { Router } from "express";
import { ProgressBodySchema, RespondBodySchema } from "@app/shared";
import { asyncHandler, HttpError } from "../lib/errors";
import { respondToAlert } from "../services/dispatch";
import { toDonorAlertDTO } from "../services/dto";
import { setAlertProgress } from "../services/requests";

export const alertsRouter = Router();

/** GET /api/alerts/:id — endpoint 15 (donor page). */
alertsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json(await toDonorAlertDTO(String(req.params.id)));
  }),
);

/** POST /api/alerts/:id/respond — endpoint 16. */
alertsRouter.post(
  "/:id/respond",
  asyncHandler(async (req, res) => {
    const parsed = RespondBodySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, "VALIDATION_ERROR", parsed.error.issues[0]!.message);
    }
    res.json(await respondToAlert(String(req.params.id), parsed.data.response));
  }),
);

/** POST /api/alerts/:id/progress — endpoint 14. */
alertsRouter.post(
  "/:id/progress",
  asyncHandler(async (req, res) => {
    const parsed = ProgressBodySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, "VALIDATION_ERROR", parsed.error.issues[0]!.message);
    }
    res.json(await setAlertProgress(String(req.params.id), parsed.data.progress));
  }),
);
