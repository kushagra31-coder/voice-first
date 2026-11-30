import { Types } from "mongoose";
import {
  CreateRequestBodySchema,
  OPEN_REQUEST_STATUSES,
  type DonorProgress,
  type RequestDTO,
} from "@app/shared";
import { config } from "../config";
import { HttpError } from "../lib/errors";
import { distanceM, fromPoint } from "../lib/geo";
import { Alert } from "../models/Alert";
import { BloodRequest, type BloodRequestDoc } from "../models/BloodRequest";
import { Donor } from "../models/Donor";
import { Hospital } from "../models/Hospital";
import { emitAlertUpdated, emitRequestUpdated } from "../socket";
import { logActivity } from "./activity";
import { clearTimersForRequest, dispatchRequest } from "./dispatch";
import { toDonorAlertDTO, toRequestDTO } from "./dto";

async function loadRequestOr404(id: string): Promise<BloodRequestDoc> {
  if (!Types.ObjectId.isValid(id)) throw new HttpError(404, "NOT_FOUND", "Request not found");
  const request = await BloodRequest.findById(id);
  if (!request) throw new HttpError(404, "NOT_FOUND", "Request not found");
  return request;
}

async function newRequestCode(): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const code = `BR-${1000 + Math.floor(Math.random() * 9000)}`;
    if (!(await BloodRequest.exists({ code }))) return code;
  }
  throw new HttpError(500, "INTERNAL", "Could not allocate a request code");
}

/** Endpoint 7 — create a request (validates, location check, duplicate check). */
export async function createRequest(rawBody: unknown): Promise<RequestDTO> {
  const parsed = CreateRequestBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new HttpError(400, "VALIDATION_ERROR", parsed.error.issues[0]!.message);
  }
  const body = parsed.data;

  const hospital = await Hospital.findOne({ slug: body.hospitalSlug });
  if (!hospital) throw new HttpError(404, "NOT_FOUND", "Hospital not found");

  let locationCheck: "matched" | "demo_bypass" | "manual";
  if (body.demoMode) {
    locationCheck = "demo_bypass";
  } else if (body.location == null) {
    locationCheck = "manual";
  } else if (distanceM(body.location, fromPoint(hospital.location)) <= 500) {
    locationCheck = "matched";
  } else {
    throw new HttpError(422, "LOCATION_MISMATCH", "You seem to be away from this hospital");
  }

  const duplicate = await BloodRequest.exists({
    hospitalId: hospital._id,
    slipId: body.slipId,
    status: { $in: [...OPEN_REQUEST_STATUSES] },
  });
  if (duplicate) {
    throw new HttpError(
      409,
      "DUPLICATE_REQUEST",
      "An open request with this slip number already exists",
    );
  }

  const request = await BloodRequest.create({
    code: await newRequestCode(),
    hospitalId: hospital._id,
    bloodGroup: body.bloodGroup,
    units: body.units,
    component: body.component,
    slipId: body.slipId,
    transcript: body.transcript,
    language: body.language,
    attendantPhone: body.attendantPhone,
    status: "pending_verification",
    verification: "pending",
    locationCheck,
  });

  await logActivity({
    hospitalId: hospital._id,
    requestId: request._id,
    type: "request_created",
    message: `New request ${request.code}: ${body.units} units ${body.bloodGroup} ${body.component} (slip ${body.slipId})`,
  });

  if (config.autoVerify) {
    return verifyRequest(request._id.toString());
  }
  const dto = await toRequestDTO(request._id);
  emitRequestUpdated(dto);
  return dto;
}

/** Endpoint 8 — list requests for one hospital, newest first. */
export async function listRequests(hospitalSlug: string | undefined): Promise<RequestDTO[]> {
  if (!hospitalSlug) {
    throw new HttpError(400, "VALIDATION_ERROR", "hospitalSlug query is required");
  }
  const hospital = await Hospital.findOne({ slug: hospitalSlug });
  if (!hospital) throw new HttpError(404, "NOT_FOUND", "Hospital not found");
  const requests = await BloodRequest.find({ hospitalId: hospital._id }).sort({ createdAt: -1 });
  return Promise.all(requests.map((r) => toRequestDTO(r._id)));
}

/** Endpoint 9 — one request. */
export async function getRequest(id: string): Promise<RequestDTO> {
  const request = await loadRequestOr404(id);
  return toRequestDTO(request._id);
}

/** Endpoint 10 — slip verified: start dispatching (atomic to prevent concurrent double-dispatch). */
export async function verifyRequest(id: string): Promise<RequestDTO> {
  if (!Types.ObjectId.isValid(id)) throw new HttpError(404, "NOT_FOUND", "Request not found");
  const request = await BloodRequest.findOneAndUpdate(
    { _id: id, status: "pending_verification" },
    { $set: { verification: "verified", status: "alerting" } },
    { new: true },
  );
  if (!request) {
    const existing = await loadRequestOr404(id);
    throw new HttpError(409, "INVALID_STATE", `Cannot verify a request in state ${existing.status}`);
  }

  await logActivity({
    hospitalId: request.hospitalId,
    requestId: request._id,
    type: "request_verified",
    message: `Slip ${request.slipId} verified`,
  });

  await dispatchRequest(request._id);

  const dto = await toRequestDTO(request._id);
  emitRequestUpdated(dto);
  return dto;
}

/** Endpoint 11 — slip check failed (atomic transition). */
export async function rejectRequest(id: string): Promise<RequestDTO> {
  if (!Types.ObjectId.isValid(id)) throw new HttpError(404, "NOT_FOUND", "Request not found");
  const request = await BloodRequest.findOneAndUpdate(
    { _id: id, status: "pending_verification" },
    { $set: { verification: "rejected", status: "rejected", closedAt: new Date() } },
    { new: true },
  );
  if (!request) {
    const existing = await loadRequestOr404(id);
    throw new HttpError(409, "INVALID_STATE", `Cannot reject a request in state ${existing.status}`);
  }

  await logActivity({
    hospitalId: request.hospitalId,
    requestId: request._id,
    type: "request_rejected",
    message: `Request ${request.code} rejected`,
  });

  const dto = await toRequestDTO(request._id);
  emitRequestUpdated(dto);
  return dto;
}

/** Endpoint 21 — attendant's phone arrives after confirmation; never blocks dispatch. */
export async function setAttendantPhone(id: string, attendantPhone: string): Promise<RequestDTO> {
  const request = await loadRequestOr404(id);
  if (request.status === "completed" || request.status === "cancelled" || request.status === "rejected") {
    throw new HttpError(409, "INVALID_STATE", `Cannot set attendant phone for a ${request.status} request`);
  }
  request.attendantPhone = attendantPhone;
  await request.save();

  const dto = await toRequestDTO(request._id);
  emitRequestUpdated(dto);
  // Donors who already accepted now see the number on their alert page.
  const accepted = await Alert.find({ requestId: request._id, status: "accepted" });
  for (const alert of accepted) {
    emitAlertUpdated(await toDonorAlertDTO(alert._id));
  }
  return dto;
}

async function cancelSentAlerts(request: BloodRequestDoc): Promise<void> {
  const sent = await Alert.find({ requestId: request._id, status: "sent" });
  clearTimersForRequest(sent.map((a) => a._id.toString()));
  for (const alert of sent) {
    alert.status = "cancelled";
    await alert.save();
    emitAlertUpdated(await toDonorAlertDTO(alert._id));
  }
}

/** Shared by close + auto-complete (CONTRACT §6 rule 6/7). */
async function completeRequest(request: BloodRequestDoc): Promise<void> {
  request.status = "completed";
  request.closedAt = new Date();
  await request.save();

  const accepted = await Alert.find({ requestId: request._id, status: "accepted" });
  if (accepted.length > 0) {
    await Donor.updateMany(
      { _id: { $in: accepted.map((a) => a.donorId) } },
      { $set: { activeRequestId: null } },
    );
  }
  await logActivity({
    hospitalId: request.hospitalId,
    requestId: request._id,
    type: "request_completed",
    message: `Request ${request.code} completed`,
  });
  emitRequestUpdated(await toRequestDTO(request._id));
}

/** Endpoint 12 — cancel from pending_verification / alerting / fulfilled. */
export async function cancelRequest(id: string): Promise<RequestDTO> {
  const request = await loadRequestOr404(id);
  if (!OPEN_REQUEST_STATUSES.includes(request.status as (typeof OPEN_REQUEST_STATUSES)[number])) {
    throw new HttpError(409, "INVALID_STATE", `Cannot cancel a request in state ${request.status}`);
  }
  await cancelSentAlerts(request);
  await Donor.updateMany({ activeRequestId: request._id }, { $set: { activeRequestId: null } });

  request.status = "cancelled";
  request.closedAt = new Date();
  await request.save();

  await logActivity({
    hospitalId: request.hospitalId,
    requestId: request._id,
    type: "request_cancelled",
    message: `Request ${request.code} cancelled`,
  });

  const dto = await toRequestDTO(request._id);
  emitRequestUpdated(dto);
  return dto;
}

/** Endpoint 13 — staff closes a request from alerting / fulfilled. */
export async function closeRequest(id: string): Promise<RequestDTO> {
  const request = await loadRequestOr404(id);
  if (request.status !== "alerting" && request.status !== "fulfilled") {
    throw new HttpError(409, "INVALID_STATE", `Cannot close a request in state ${request.status}`);
  }
  await cancelSentAlerts(request);
  await completeRequest(request);
  return toRequestDTO(request._id);
}

/** Endpoint 14 — donor progress on an accepted alert (CONTRACT §6 rule 6). */
export async function setAlertProgress(
  alertId: string,
  progress: Exclude<DonorProgress, "none">,
): Promise<RequestDTO> {
  if (!Types.ObjectId.isValid(alertId)) throw new HttpError(404, "NOT_FOUND", "Alert not found");
  const alert = await Alert.findById(alertId);
  if (!alert) throw new HttpError(404, "NOT_FOUND", "Alert not found");
  if (alert.status !== "accepted") {
    throw new HttpError(409, "INVALID_STATE", "Progress is only allowed on accepted alerts");
  }
  if (progress === "arrived" && alert.progress !== "none") {
    throw new HttpError(409, "INVALID_STATE", `Donor has already ${alert.progress}`);
  }
  if (progress === "donated" && alert.progress !== "none" && alert.progress !== "arrived") {
    throw new HttpError(409, "INVALID_STATE", `Donor has already ${alert.progress}`);
  }

  alert.progress = progress;
  await alert.save();

  const request = await BloodRequest.findById(alert.requestId);
  if (!request) throw new HttpError(500, "INTERNAL", "Request missing for alert");
  const donor = await Donor.findById(alert.donorId);
  if (!donor) throw new HttpError(500, "INTERNAL", "Donor missing for alert");

  await logActivity({
    hospitalId: request.hospitalId,
    requestId: request._id,
    type: progress === "arrived" ? "donor_arrived" : "donor_donated",
    message:
      progress === "arrived"
        ? `${donor.name} arrived at blood bank`
        : `${donor.name} donated 1 unit`,
    meta: { donorId: donor._id.toString() },
  });

  emitAlertUpdated(await toDonorAlertDTO(alert._id));

  if (progress === "donated" && request.status === "fulfilled") {
    const accepted = await Alert.find({ requestId: request._id, status: "accepted" });
    if (accepted.length > 0 && accepted.every((a) => a.progress === "donated")) {
      await completeRequest(request);
      return toRequestDTO(request._id);
    }
  }

  const dto = await toRequestDTO(request._id);
  emitRequestUpdated(dto);
  return dto;
}
