import { Types } from "mongoose";
import { maskPhone, type ActivityDTO, type AlertSummaryDTO, type DonorAlertDTO, type DonorDTO, type HospitalDTO, type RequestDTO } from "@app/shared";
import { HttpError } from "../lib/errors";
import { distanceM, fromPoint } from "../lib/geo";
import { Activity, type ActivityDoc } from "../models/Activity";
import { Alert, type AlertDoc } from "../models/Alert";
import { BloodRequest } from "../models/BloodRequest";
import { Donor, type DonorDoc } from "../models/Donor";
import { Hospital, type HospitalDoc } from "../models/Hospital";
import { eligibleOn, isEligible } from "./eligibility";

function iso(d: Date | null | undefined): string | null {
  return d ? d.toISOString() : null;
}

export function toHospitalDTO(h: HospitalDoc): HospitalDTO {
  const { lat, lng } = fromPoint(h.location);
  return {
    id: h._id.toString(),
    slug: h.slug,
    name: h.name,
    city: h.city,
    address: h.address,
    location: { lat, lng },
    bloodBankPhone: h.bloodBankPhone,
    mapsUrl: `https://maps.google.com/?q=${lat},${lng}`,
  };
}

export function toDonorDTO(donor: DonorDoc, opts: { hospital?: HospitalDoc; now?: Date }): DonorDTO {
  const now = opts.now ?? new Date();
  const lastDonatedAt = donor.lastDonatedAt ?? null;
  return {
    id: donor._id.toString(),
    name: donor.name,
    bloodGroup: donor.bloodGroup,
    phoneMasked: maskPhone(donor.phone),
    language: donor.language,
    lastDonatedAt: iso(lastDonatedAt),
    eligible: isEligible(lastDonatedAt, now),
    eligibleOn: iso(eligibleOn(lastDonatedAt, now)),
    distanceKm: opts.hospital
      ? Math.round(distanceM(fromPoint(opts.hospital.location), fromPoint(donor.location)) / 100) / 10
      : null,
    busy: donor.activeRequestId != null,
    joinedVia: donor.joinedVia,
  };
}

export function toAlertSummaryDTO(alert: AlertDoc, donor: DonorDoc): AlertSummaryDTO {
  return {
    id: alert._id.toString(),
    donor: {
      id: donor._id.toString(),
      name: donor.name,
      bloodGroup: donor.bloodGroup,
      language: donor.language,
    },
    distanceKm: alert.distanceKm,
    etaMinutes: alert.etaMinutes,
    status: alert.status,
    progress: alert.progress,
    phone: alert.status === "accepted" ? donor.phone : null,
    phoneMasked: maskPhone(donor.phone),
    channel: "whatsapp",
    simulated: alert.simulated,
    callPlacedAt: iso(alert.callPlacedAt),
    respondedAt: iso(alert.respondedAt),
  };
}

export async function toRequestDTO(requestId: Types.ObjectId | string): Promise<RequestDTO> {
  if (!Types.ObjectId.isValid(requestId.toString())) {
    throw new HttpError(404, "NOT_FOUND", "Request not found");
  }
  const request = await BloodRequest.findById(requestId);
  if (!request) throw new HttpError(404, "NOT_FOUND", "Request not found");
  const hospital = await Hospital.findById(request.hospitalId);
  if (!hospital) throw new HttpError(500, "INTERNAL", "Hospital missing for request");

  const alerts = await Alert.find({ requestId: request._id }).sort({ distanceKm: 1 });
  const summaries = await Promise.all(
    alerts.map(async (a) => {
      const donor = await Donor.findById(a.donorId);
      if (!donor) throw new HttpError(500, "INTERNAL", "Donor missing for alert");
      return toAlertSummaryDTO(a, donor);
    }),
  );

  return {
    id: request._id.toString(),
    code: request.code,
    hospital: { id: hospital._id.toString(), slug: hospital.slug, name: hospital.name },
    bloodGroup: request.bloodGroup,
    units: request.units,
    component: request.component,
    slipId: request.slipId,
    transcript: request.transcript,
    language: request.language,
    attendantPhoneMasked: request.attendantPhone ? maskPhone(request.attendantPhone) : null,
    status: request.status,
    verification: request.verification,
    locationCheck: request.locationCheck,
    funnel: {
      groupInCity: request.funnel?.groupInCity ?? 0,
      within5km: request.funnel?.within5km ?? 0,
      eligible: request.funnel?.eligible ?? 0,
      alerted: request.funnel?.alerted ?? 0,
    },
    confirmedCount: request.confirmedCount,
    alerts: summaries,
    createdAt: request.createdAt.toISOString(),
    updatedAt: request.updatedAt.toISOString(),
    closedAt: iso(request.closedAt),
  };
}

export async function toDonorAlertDTO(alertId: Types.ObjectId | string): Promise<DonorAlertDTO> {
  if (!Types.ObjectId.isValid(alertId.toString())) {
    throw new HttpError(404, "NOT_FOUND", "Alert not found");
  }
  const alert = await Alert.findById(alertId);
  if (!alert) throw new HttpError(404, "NOT_FOUND", "Alert not found");
  const donor = await Donor.findById(alert.donorId);
  const request = await BloodRequest.findById(alert.requestId);
  if (!donor || !request) throw new HttpError(500, "INTERNAL", "Alert references missing data");
  const hospital = await Hospital.findById(request.hospitalId);
  if (!hospital) throw new HttpError(500, "INTERNAL", "Hospital missing for request");
  const { lat, lng } = fromPoint(hospital.location);

  return {
    id: alert._id.toString(),
    status: alert.status,
    progress: alert.progress,
    donor: { name: donor.name, language: donor.language },
    request: {
      code: request.code,
      bloodGroup: request.bloodGroup,
      units: request.units,
      component: request.component,
      status: request.status,
    },
    hospital: {
      name: hospital.name,
      address: hospital.address,
      mapsUrl: `https://maps.google.com/?q=${lat},${lng}`,
      bloodBankPhone: hospital.bloodBankPhone,
    },
    distanceKm: alert.distanceKm,
    etaMinutes: alert.etaMinutes,
    attendantPhone:
      alert.status === "accepted" ? (request.attendantPhone ?? hospital.bloodBankPhone) : null,
  };
}

export async function toActivityDTO(activity: ActivityDoc): Promise<ActivityDTO> {
  let requestCode: string | null = null;
  if (activity.requestId) {
    const request = await BloodRequest.findById(activity.requestId).select("code");
    requestCode = request?.code ?? null;
  }
  return {
    id: activity._id.toString(),
    type: activity.type,
    message: activity.message,
    requestId: activity.requestId ? activity.requestId.toString() : null,
    requestCode,
    createdAt: activity.createdAt.toISOString(),
  };
}
