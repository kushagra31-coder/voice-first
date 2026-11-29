import { Router } from "express";
import { AttendantPhoneBodySchema } from "@app/shared";
import { asyncHandler, HttpError } from "../lib/errors";
import {
  cancelRequest,
  closeRequest,
  createRequest,
  getRequest,
  listRequests,
  rejectRequest,
  setAttendantPhone,
  verifyRequest,
} from "../services/requests";

export const requestsRouter = Router();

/** POST /api/requests — endpoint 7. */
requestsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    res.status(201).json(await createRequest(req.body));
  }),
);

/** GET /api/requests?hospitalSlug= — endpoint 8. */
requestsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const slug = typeof req.query.hospitalSlug === "string" ? req.query.hospitalSlug : undefined;
    res.json(await listRequests(slug));
  }),
);

/** GET /api/requests/:id — endpoint 9. */
requestsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json(await getRequest(String(req.params.id)));
  }),
);

/** POST /api/requests/:id/verify — endpoint 10. */
requestsRouter.post(
  "/:id/verify",
  asyncHandler(async (req, res) => {
    res.json(await verifyRequest(String(req.params.id)));
  }),
);

/** POST /api/requests/:id/reject — endpoint 11. */
requestsRouter.post(
  "/:id/reject",
  asyncHandler(async (req, res) => {
    res.json(await rejectRequest(String(req.params.id)));
  }),
);

/** POST /api/requests/:id/cancel — endpoint 12. */
requestsRouter.post(
  "/:id/cancel",
  asyncHandler(async (req, res) => {
    res.json(await cancelRequest(String(req.params.id)));
  }),
);

/** POST /api/requests/:id/close — endpoint 13. */
requestsRouter.post(
  "/:id/close",
  asyncHandler(async (req, res) => {
    res.json(await closeRequest(String(req.params.id)));
  }),
);

/** POST /api/requests/:id/attendant-phone — endpoint 21. */
requestsRouter.post(
  "/:id/attendant-phone",
  asyncHandler(async (req, res) => {
    const parsed = AttendantPhoneBodySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, "VALIDATION_ERROR", parsed.error.issues[0]!.message);
    }
    res.json(await setAttendantPhone(String(req.params.id), parsed.data.attendantPhone));
  }),
);
