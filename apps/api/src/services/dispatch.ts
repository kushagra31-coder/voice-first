import { Types } from "mongoose";
import { etaMinutes, type DonorAlertDTO } from "@app/shared";
import { config } from "../config";
import { HttpError } from "../lib/errors";
import { Alert } from "../models/Alert";
import { BloodRequest } from "../models/BloodRequest";
import { Donor } from "../models/Donor";
import { Hospital } from "../models/Hospital";
import { emitAlertUpdated, emitRequestUpdated } from "../socket";
import { logActivity } from "./activity";
import { toDonorAlertDTO, toRequestDTO } from "./dto";
import { findEligibleDonors } from "./matching";
import { placeVoiceCall, sendWhatsAppAlert } from "./notify";

const callTimers = new Map<string, NodeJS.Timeout>(); // key = alertId
const acceptTimers = new Map<string, NodeJS.Timeout>(); // key = alertId (demo auto-accept)

export function clearTimersForRequest(alertIds: string[]): void {
  for (const id of alertIds) {
    const call = callTimers.get(id);
    if (call) {
      clearTimeout(call);
      callTimers.delete(id);
    }
    const accept = acceptTimers.get(id);
    if (accept) {
      clearTimeout(accept);
      acceptTimers.delete(id);
    }
  }
}

async function callFallback(alertId: string): Promise<void> {
  callTimers.delete(alertId);
  const alert = await Alert.findById(alertId);
  if (!alert || alert.status !== "sent") return;
  const donor = await Donor.findById(alert.donorId);
  const request = await BloodRequest.findById(alert.requestId);
  if (!donor || !request) return;

  alert.callPlacedAt = new Date();
  await alert.save();
  await placeVoiceCall(
    donor,
    `Urgent: ${request.units} units ${request.bloodGroup} needed. Please open your alert link to respond.`,
  );
  await logActivity({
    hospitalId: request.hospitalId,
    requestId: request._id,
    type: "call_placed",
    message: `Voice call placed to ${donor.name} (simulated)`,
    meta: { donorId: donor._id.toString(), channel: "voice" },
  });
  emitAlertUpdated(await toDonorAlertDTO(alert._id));
  emitRequestUpdated(await toRequestDTO(request._id));
}

/** CONTRACT §6 rules 1–3 + 8: create alerts for every eligible donor and notify them. */
export async function dispatchRequest(requestId: Types.ObjectId): Promise<void> {
  const request = await BloodRequest.findById(requestId);
  if (!request) return;
  const hospital = await Hospital.findById(request.hospitalId);
  if (!hospital) return;

  const { funnel, matches } = await findEligibleDonors(hospital, request.bloodGroup);

  for (const { donor, distanceM } of matches) {
    const distanceKm = Math.round(distanceM / 100) / 10;
    const alert = await Alert.create({
      requestId: request._id,
      donorId: donor._id,
      distanceKm,
      etaMinutes: etaMinutes(distanceKm),
      status: "sent",
      simulated: true,
    });
    const link = `${config.publicWebUrl}/donor/${alert._id.toString()}`;
    const text =
      `Urgent: ${request.units} units ${request.bloodGroup} needed at ${hospital.name}, ${hospital.city} ` +
      `(${distanceKm} km from you). Slip verified. Reply on: ${link}`;
    const { simulated } = await sendWhatsAppAlert(donor, text);
    if (alert.simulated !== simulated) {
      alert.simulated = simulated;
      await alert.save();
    }
    await logActivity({
      hospitalId: hospital._id,
      requestId: request._id,
      type: "alert_sent",
      message: `WhatsApp alert sent to ${donor.name} (simulated)`,
      meta: { donorId: donor._id.toString(), channel: "whatsapp" },
    });

    const alertId = alert._id.toString();
    const callTimer = setTimeout(() => {
      void callFallback(alertId).catch(() => undefined);
    }, config.callFallbackSeconds * 1000);
    callTimer.unref();
    callTimers.set(alertId, callTimer);

    if (config.demoAutoAccept) {
      const acceptTimer = setTimeout(
        () => {
          acceptTimers.delete(alertId);
          void respondToAlert(alertId, "yes").catch(() => undefined);
        },
        8000 + Math.random() * 12000, // random 8–20 s
      );
      acceptTimer.unref();
      acceptTimers.set(alertId, acceptTimer);
    }
  }

  request.funnel = { ...funnel, alerted: matches.length };
  await request.save();

  if (matches.length === 0) {
    await logActivity({
      hospitalId: hospital._id,
      requestId: request._id,
      type: "no_donors",
      message: `No eligible ${request.bloodGroup} donors within 5 km — use backup contacts`,
    });
  }

  emitRequestUpdated(await toRequestDTO(request._id));
}

/** CONTRACT §6 rules 4–5: a donor taps Haan / Abhi nahi on their alert page. */
export async function respondToAlert(
  alertId: string,
  response: "yes" | "no",
): Promise<DonorAlertDTO> {
  if (!Types.ObjectId.isValid(alertId)) {
    throw new HttpError(404, "NOT_FOUND", "Alert not found");
  }
  const alert = await Alert.findById(alertId);
  if (!alert) throw new HttpError(404, "NOT_FOUND", "Alert not found");
  if (alert.status !== "sent") {
    throw new HttpError(409, "INVALID_STATE", "This alert is no longer active");
  }
  const request = await BloodRequest.findById(alert.requestId);
  if (!request) throw new HttpError(404, "NOT_FOUND", "Request not found");

  clearTimersForRequest([alertId]);

  if (request.status !== "alerting") {
    alert.status = "cancelled";
    await alert.save();
    emitAlertUpdated(await toDonorAlertDTO(alert._id));
    throw new HttpError(409, "INVALID_STATE", "This request is no longer alerting donors");
  }

  const donor = await Donor.findById(alert.donorId);
  if (!donor) throw new HttpError(500, "INTERNAL", "Donor missing for alert");
  const now = new Date();

  if (response === "yes") {
    // A donor alerted by two requests must not accept both (would be counted twice).
    if (donor.activeRequestId && !donor.activeRequestId.equals(request._id)) {
      alert.status = "cancelled";
      await alert.save();
      emitAlertUpdated(await toDonorAlertDTO(alert._id));
      throw new HttpError(409, "INVALID_STATE", "You are already helping with another request");
    }
    alert.status = "accepted";
    alert.respondedAt = now;
    await alert.save();

    donor.activeRequestId = request._id;
    await donor.save();

    // Atomic increment so two donors accepting at the same time count correctly.
    const updated = await BloodRequest.findOneAndUpdate(
      { _id: request._id },
      { $inc: { confirmedCount: 1 } },
      { new: true },
    );
    const confirmedCount = updated?.confirmedCount ?? request.confirmedCount + 1;

    await logActivity({
      hospitalId: request.hospitalId,
      requestId: request._id,
      type: "donor_accepted",
      message: `${donor.name} accepted — ETA ${alert.etaMinutes} min`,
      meta: { donorId: donor._id.toString() },
    });

    if (updated && confirmedCount >= request.units && updated.status === "alerting") {
      updated.status = "fulfilled";
      await updated.save();

      const others = await Alert.find({ requestId: request._id, status: "sent" });
      clearTimersForRequest(others.map((o) => o._id.toString()));
      for (const other of others) {
        other.status = "cancelled";
        await other.save();
        emitAlertUpdated(await toDonorAlertDTO(other._id));
      }
      await logActivity({
        hospitalId: request.hospitalId,
        requestId: request._id,
        type: "request_fulfilled",
        message: "Requirement fulfilled — remaining donors notified",
      });
    }
  } else {
    alert.status = "declined";
    alert.respondedAt = now;
    await alert.save();

    donor.declinedUntil = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    await donor.save();

    await logActivity({
      hospitalId: request.hospitalId,
      requestId: request._id,
      type: "donor_declined",
      message: `${donor.name} declined the request`,
      meta: { donorId: donor._id.toString() },
    });
  }

  emitAlertUpdated(await toDonorAlertDTO(alert._id));
  emitRequestUpdated(await toRequestDTO(request._id));
  return toDonorAlertDTO(alert._id);
}
