import {
  AttendantPhoneBodySchema,
  CreateRequestBodySchema,
  JoinDonorBodySchema,
  OPEN_REQUEST_STATUSES,
  ProgressBodySchema,
  RespondBodySchema,
  etaMinutes,
  maskPhone,
  type ActivityDTO,
  type ActivityType,
  type AlertStatus,
  type AlertSummaryDTO,
  type BloodGroup,
  type Component,
  type DonorAlertDTO,
  type DonorDTO,
  type DonorProgress,
  type Funnel,
  type HospitalDTO,
  type Language,
  type LatLng,
  type LocationCheck,
  type RequestDTO,
  type RequestStatus,
  type SocketRoom,
  type StatsDTO,
  type Verification,
} from "@app/shared";
import { ApiClientError, type Api } from "./api";
import {
  DONOR_SEEDS,
  HOSPITAL_SEEDS,
  MY_HOSPITAL_CENTER,
  distanceMeters,
  offsetKm,
} from "./mock-data";
import type { RoomHandlers } from "./socket";

const DAY_MS = 24 * 60 * 60 * 1000;
const NINETY_DAYS_MS = 90 * DAY_MS;
const CALL_FALLBACK_MS = 45_000;

type InternalHospital = HospitalDTO;

type InternalDonor = {
  id: string;
  name: string;
  phone: string;
  bloodGroup: BloodGroup;
  location: LatLng;
  distanceFromMyHospitalKm: number | null;
  lastDonatedAt: number | null;
  language: Language;
  declinedUntil: number | null;
  activeRequestId: string | null;
  joinedVia: "seed" | "join";
};

type InternalAlert = {
  id: string;
  requestId: string;
  donorId: string;
  distanceKm: number;
  etaMinutes: number;
  status: AlertStatus;
  progress: DonorProgress;
  channel: "whatsapp";
  simulated: boolean;
  callPlacedAt: string | null;
  respondedAt: string | null;
  updatedAt: number;
};

type InternalRequest = {
  id: string;
  code: string;
  hospitalId: string;
  bloodGroup: BloodGroup;
  units: number;
  component: Component;
  slipId: string;
  transcript: string;
  language: Language;
  attendantPhone: string | null;
  status: RequestStatus;
  verification: Verification;
  locationCheck: LocationCheck;
  funnel: Funnel;
  confirmedCount: number;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
};

type InternalActivity = ActivityDTO & {
  hospitalId: string;
};

function isOpenStatus(status: RequestStatus): boolean {
  return (OPEN_REQUEST_STATUSES as readonly RequestStatus[]).includes(status);
}

export type MockApiOptions = {
  autoAccept?: boolean;
  /** ms after dispatch before the first alert auto-accepts (default 8000) */
  acceptFirstMs?: number;
  /** extra ms between each following auto-accept (default 4000) */
  acceptEveryMs?: number;
};

export function createMockApi(opts?: MockApiOptions): Api {
  const autoAccept = opts?.autoAccept ?? false;
  const acceptFirstMs = opts?.acceptFirstMs ?? 8000;
  const acceptEveryMs = opts?.acceptEveryMs ?? 4000;

  let seq = 1;
  const nextId = (prefix: string) => `${prefix}_${seq++}`;

  const hospitals = new Map<string, InternalHospital>();
  const hospitalsBySlug = new Map<string, InternalHospital>();
  const donors = new Map<string, InternalDonor>();
  const requests = new Map<string, InternalRequest>();
  const alerts = new Map<string, InternalAlert>();
  const activities: InternalActivity[] = [];
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const subscribers = new Map<SocketRoom, Set<RoomHandlers>>();

  function scheduleTimer(fn: () => void, ms: number): void {
    const handle = setTimeout(() => {
      timers.delete(handle);
      fn();
    }, ms);
    timers.add(handle);
  }

  function clearAllTimers(): void {
    for (const handle of timers) {
      clearTimeout(handle);
    }
    timers.clear();
  }

  function seedState(): void {
    clearAllTimers();
    hospitals.clear();
    hospitalsBySlug.clear();
    donors.clear();
    requests.clear();
    alerts.clear();
    activities.length = 0;
    seq = 1;

    for (const h of HOSPITAL_SEEDS) {
      const dto: InternalHospital = {
        id: nextId("hosp"),
        slug: h.slug,
        name: h.name,
        city: h.city,
        address: h.address,
        location: { lat: h.lat, lng: h.lng },
        bloodBankPhone: h.bloodBankPhone,
        mapsUrl: `https://maps.google.com/?q=${h.lat},${h.lng}`,
      };
      hospitals.set(dto.id, dto);
      hospitalsBySlug.set(dto.slug, dto);
    }

    const now = Date.now();
    for (const d of DONOR_SEEDS) {
      const donor: InternalDonor = {
        id: nextId("donor"),
        name: d.name,
        phone: d.phone,
        bloodGroup: d.bloodGroup,
        location: offsetKm(MY_HOSPITAL_CENTER, d.northKm, d.eastKm),
        distanceFromMyHospitalKm: d.distanceKm,
        lastDonatedAt: d.lastDonatedDaysAgo === null ? null : now - d.lastDonatedDaysAgo * DAY_MS,
        language: d.language,
        declinedUntil: null,
        activeRequestId: null,
        joinedVia: "seed",
      };
      donors.set(donor.id, donor);
    }
  }

  seedState();

  function distanceToHospitalKm(donor: InternalDonor, hospital: InternalHospital): number {
    if (hospital.slug === "my-hospital" && donor.distanceFromMyHospitalKm !== null) {
      return donor.distanceFromMyHospitalKm;
    }
    return Math.round((distanceMeters(donor.location, hospital.location) / 1000) * 10) / 10;
  }

  function isDonorEligibleAt(donor: InternalDonor, now: number): { eligible: boolean; eligibleOn: string | null } {
    if (donor.lastDonatedAt === null) {
      return { eligible: true, eligibleOn: null };
    }
    const eligibleAt = donor.lastDonatedAt + NINETY_DAYS_MS;
    if (now >= eligibleAt) {
      return { eligible: true, eligibleOn: null };
    }
    return { eligible: false, eligibleOn: new Date(eligibleAt).toISOString() };
  }

  function toAlertSummaryDTO(alert: InternalAlert): AlertSummaryDTO {
    const donor = donors.get(alert.donorId)!;
    return {
      id: alert.id,
      donor: {
        id: donor.id,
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
      channel: alert.channel,
      simulated: alert.simulated,
      callPlacedAt: alert.callPlacedAt,
      respondedAt: alert.respondedAt,
    };
  }

  function toRequestDTO(req: InternalRequest): RequestDTO {
    const hospital = hospitals.get(req.hospitalId)!;
    const reqAlerts = Array.from(alerts.values())
      .filter((a) => a.requestId === req.id)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .map(toAlertSummaryDTO);

    return {
      id: req.id,
      code: req.code,
      hospital: {
        id: hospital.id,
        slug: hospital.slug,
        name: hospital.name,
      },
      bloodGroup: req.bloodGroup,
      units: req.units,
      component: req.component,
      slipId: req.slipId,
      transcript: req.transcript,
      language: req.language,
      attendantPhoneMasked: req.attendantPhone ? maskPhone(req.attendantPhone) : null,
      status: req.status,
      verification: req.verification,
      locationCheck: req.locationCheck,
      funnel: { ...req.funnel },
      confirmedCount: req.confirmedCount,
      alerts: reqAlerts,
      createdAt: req.createdAt,
      updatedAt: req.updatedAt,
      closedAt: req.closedAt,
    };
  }

  function toDonorAlertDTO(alert: InternalAlert): DonorAlertDTO {
    const donor = donors.get(alert.donorId)!;
    const req = requests.get(alert.requestId)!;
    const hospital = hospitals.get(req.hospitalId)!;
    return {
      id: alert.id,
      status: alert.status,
      progress: alert.progress,
      donor: {
        name: donor.name,
        language: donor.language,
      },
      request: {
        code: req.code,
        bloodGroup: req.bloodGroup,
        units: req.units,
        component: req.component,
        status: req.status,
      },
      hospital: {
        name: hospital.name,
        address: hospital.address,
        mapsUrl: hospital.mapsUrl,
        bloodBankPhone: hospital.bloodBankPhone,
      },
      distanceKm: alert.distanceKm,
      etaMinutes: alert.etaMinutes,
      attendantPhone:
        alert.status === "accepted" ? (req.attendantPhone ?? hospital.bloodBankPhone) : null,
    };
  }

  function emitToRoom(room: SocketRoom, fn: (handlers: RoomHandlers) => void): void {
    const set = subscribers.get(room);
    if (!set) return;
    for (const handlers of Array.from(set)) {
      fn(handlers);
    }
  }

  function emitRequestUpdated(req: InternalRequest): void {
    const dto = toRequestDTO(req);
    const hospital = hospitals.get(req.hospitalId)!;
    emitToRoom(`request:${req.id}`, (h) => h.onRequestUpdated?.(dto));
    emitToRoom(`hospital:${hospital.slug}`, (h) => h.onRequestUpdated?.(dto));
  }

  function emitAlertUpdated(alert: InternalAlert): void {
    const dto = toDonorAlertDTO(alert);
    emitToRoom(`alert:${alert.id}`, (h) => h.onAlertUpdated?.(dto));
  }

  function logActivity(
    hospitalId: string,
    type: ActivityType,
    message: string,
    req: InternalRequest | null,
  ): ActivityDTO {
    const entry: InternalActivity = {
      id: nextId("act"),
      hospitalId,
      type,
      message,
      requestId: req ? req.id : null,
      requestCode: req ? req.code : null,
      createdAt: new Date().toISOString(),
    };
    activities.unshift(entry);
    const dto: ActivityDTO = {
      id: entry.id,
      type: entry.type,
      message: entry.message,
      requestId: entry.requestId,
      requestCode: entry.requestCode,
      createdAt: entry.createdAt,
    };
    const hospital = hospitals.get(hospitalId)!;
    emitToRoom(`hospital:${hospital.slug}`, (h) => h.onActivity?.(dto));
    if (req) {
      emitToRoom(`request:${req.id}`, (h) => h.onActivity?.(dto));
    }
    return dto;
  }

  function requireHospitalBySlug(slug: string): InternalHospital {
    const hospital = hospitalsBySlug.get(slug);
    if (!hospital) {
      throw new ApiClientError(404, "NOT_FOUND", `Hospital not found: ${slug}`);
    }
    return hospital;
  }

  function requireRequest(id: string): InternalRequest {
    const req = requests.get(id);
    if (!req) {
      throw new ApiClientError(404, "NOT_FOUND", `Request not found: ${id}`);
    }
    return req;
  }

  function requireAlert(id: string): InternalAlert {
    const alert = alerts.get(id);
    if (!alert) {
      throw new ApiClientError(404, "NOT_FOUND", `Alert not found: ${id}`);
    }
    return alert;
  }

  function clearAcceptedDonorsForRequest(reqId: string): void {
    for (const donor of donors.values()) {
      if (donor.activeRequestId === reqId) {
        donor.activeRequestId = null;
      }
    }
  }

  function cancelSentAlertsForRequest(reqId: string): InternalAlert[] {
    const changed: InternalAlert[] = [];
    const now = Date.now();
    for (const alert of alerts.values()) {
      if (alert.requestId === reqId && alert.status === "sent") {
        alert.status = "cancelled";
        alert.updatedAt = now;
        changed.push(alert);
      }
    }
    return changed;
  }

  function dispatchRequest(req: InternalRequest): void {
    const hospital = hospitals.get(req.hospitalId)!;
    const now = Date.now();

    const sameGroup = Array.from(donors.values()).filter((d) => d.bloodGroup === req.bloodGroup);
    const withDist = sameGroup.map((d) => ({ donor: d, distanceKm: distanceToHospitalKm(d, hospital) }));
    const within5km = withDist.filter((item) => item.distanceKm <= 5);
    const eligible = within5km.filter(({ donor }) => {
      const { eligible: isElig } = isDonorEligibleAt(donor, now);
      const notBusy = donor.activeRequestId === null;
      const notDeclined = donor.declinedUntil === null || donor.declinedUntil <= now;
      return isElig && notBusy && notDeclined;
    });

    eligible.sort((a, b) => a.distanceKm - b.distanceKm);

    req.funnel = {
      groupInCity: sameGroup.length,
      within5km: within5km.length,
      eligible: eligible.length,
      alerted: eligible.length,
    };
    req.status = "alerting";
    req.verification = "verified";
    req.updatedAt = new Date().toISOString();

    const createdAlerts: InternalAlert[] = [];
    for (const { donor, distanceKm } of eligible) {
      const alert: InternalAlert = {
        id: nextId("alert"),
        requestId: req.id,
        donorId: donor.id,
        distanceKm,
        etaMinutes: etaMinutes(distanceKm),
        status: "sent",
        progress: "none",
        channel: "whatsapp",
        simulated: true,
        callPlacedAt: null,
        respondedAt: null,
        updatedAt: now,
      };
      alerts.set(alert.id, alert);
      createdAlerts.push(alert);
      logActivity(
        hospital.id,
        "alert_sent",
        `WhatsApp alert sent to ${donor.name} (simulated)`,
        req,
      );
    }

    if (eligible.length === 0) {
      logActivity(hospital.id, "no_donors", "No eligible donors within 5 km", req);
    }

    createdAlerts.forEach((alert, index) => {
      scheduleTimer(() => {
        const currentAlert = alerts.get(alert.id);
        const currentReq = requests.get(req.id);
        if (!currentAlert || !currentReq) return;
        if (currentAlert.status !== "sent" || currentReq.status !== "alerting") return;
        const donor = donors.get(currentAlert.donorId);
        const nowIso = new Date().toISOString();
        currentAlert.callPlacedAt = nowIso;
        currentAlert.updatedAt = Date.now();
        currentReq.updatedAt = nowIso;
        logActivity(
          currentReq.hospitalId,
          "call_placed",
          `Voice call placed to ${donor?.name ?? "donor"} (simulated)`,
          currentReq,
        );
        emitAlertUpdated(currentAlert);
        emitRequestUpdated(currentReq);
      }, CALL_FALLBACK_MS);

      if (autoAccept) {
        scheduleTimer(() => {
          const currentAlert = alerts.get(alert.id);
          if (!currentAlert || currentAlert.status !== "sent") return;
          void respondToAlertInternal(currentAlert.id, "yes");
        }, acceptFirstMs + index * acceptEveryMs);
      }
    });
  }

  function respondToAlertInternal(alertId: string, response: "yes" | "no"): DonorAlertDTO {
    const parsed = RespondBodySchema.safeParse({ response });
    if (!parsed.success) {
      throw new ApiClientError(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid response");
    }

    const alert = requireAlert(alertId);
    if (alert.status !== "sent") {
      throw new ApiClientError(409, "INVALID_STATE", `Alert is already ${alert.status}`);
    }

    const req = requireRequest(alert.requestId);
    const donor = donors.get(alert.donorId)!;
    const now = Date.now();
    const nowIso = new Date(now).toISOString();

    if (parsed.data.response === "yes") {
      alert.status = "accepted";
      alert.respondedAt = nowIso;
      alert.updatedAt = now;
      donor.activeRequestId = req.id;
      req.confirmedCount += 1;
      req.updatedAt = nowIso;

      logActivity(req.hospitalId, "donor_accepted", `${donor.name} accepted request ${req.code}`, req);

      const cancelled: InternalAlert[] = [];
      if (req.confirmedCount >= req.units) {
        req.status = "fulfilled";
        cancelled.push(...cancelSentAlertsForRequest(req.id));
        logActivity(
          req.hospitalId,
          "request_fulfilled",
          "Requirement fulfilled — remaining donors notified",
          req,
        );
      }

      emitAlertUpdated(alert);
      for (const c of cancelled) {
        emitAlertUpdated(c);
      }
      emitRequestUpdated(req);
    } else {
      alert.status = "declined";
      alert.respondedAt = nowIso;
      alert.updatedAt = now;
      donor.declinedUntil = now + DAY_MS;
      req.updatedAt = nowIso;

      logActivity(req.hospitalId, "donor_declined", `${donor.name} declined request ${req.code}`, req);
      emitAlertUpdated(alert);
      emitRequestUpdated(req);
    }

    return toDonorAlertDTO(alert);
  }

  return {
    async health() {
      return { ok: true, db: "up" };
    },

    async getConfig() {
      return {
        demoMode: true,
        autoVerify: true,
        autoAccept,
        callFallbackSeconds: 45,
        integrations: {
          whatsapp: "key not set",
          voiceCall: "key not set",
          sarvam: "key not set",
        },
      };
    },

    async listHospitals() {
      return Array.from(hospitals.values());
    },

    async nearestHospital(lat, lng) {
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        throw new ApiClientError(400, "VALIDATION_ERROR", "Invalid coordinates");
      }
      let best: InternalHospital | null = null;
      let bestDist = Infinity;
      for (const hospital of hospitals.values()) {
        const d = distanceMeters({ lat, lng }, hospital.location);
        if (d < bestDist) {
          bestDist = d;
          best = hospital;
        }
      }
      if (!best || bestDist > 500) {
        return { hospital: null, distanceM: null };
      }
      return { hospital: best, distanceM: Math.round(bestDist) };
    },

    async getHospital(slug) {
      return requireHospitalBySlug(slug);
    },

    async getStats(slug) {
      const hospital = requireHospitalBySlug(slug);
      const hospRequests = Array.from(requests.values()).filter((r) => r.hospitalId === hospital.id);
      const hospRequestIds = new Set(hospRequests.map((r) => r.id));

      const openRequests = hospRequests.filter((r) => isOpenStatus(r.status)).length;
      const pendingVerification = hospRequests.filter((r) => r.status === "pending_verification").length;

      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const midnightMs = startOfDay.getTime();

      let donorsOnTheWay = 0;
      let unitsCollectedToday = 0;
      for (const alert of alerts.values()) {
        if (!hospRequestIds.has(alert.requestId)) continue;
        if (alert.status === "accepted" && alert.progress === "none") {
          donorsOnTheWay += 1;
        }
        if (alert.progress === "donated" && alert.updatedAt >= midnightMs) {
          unitsCollectedToday += 1;
        }
      }

      return { openRequests, pendingVerification, donorsOnTheWay, unitsCollectedToday };
    },

    async createRequest(body) {
      const parsed = CreateRequestBodySchema.safeParse(body);
      if (!parsed.success) {
        throw new ApiClientError(
          400,
          "VALIDATION_ERROR",
          parsed.error.issues[0]?.message ?? "Invalid request body",
        );
      }
      const input = parsed.data;
      const hospital = requireHospitalBySlug(input.hospitalSlug);

      const duplicate = Array.from(requests.values()).find(
        (r) =>
          r.hospitalId === hospital.id &&
          r.slipId === input.slipId &&
          isOpenStatus(r.status),
      );
      if (duplicate) {
        throw new ApiClientError(
          409,
          "DUPLICATE_REQUEST",
          "An open request with this slip number already exists",
        );
      }

      let locationCheck: LocationCheck;
      if (input.demoMode) {
        locationCheck = "demo_bypass";
      } else if (input.location === null) {
        locationCheck = "manual";
      } else {
        const distM = distanceMeters(input.location, hospital.location);
        if (distM <= 500) {
          locationCheck = "matched";
        } else {
          throw new ApiClientError(
            422,
            "LOCATION_MISMATCH",
            "Location is more than 500 m from the selected hospital",
          );
        }
      }

      const nowIso = new Date().toISOString();
      const codeNum = 1000 + ((seq * 7919) % 9000);
      const req: InternalRequest = {
        id: nextId("req"),
        code: `BR-${codeNum}`,
        hospitalId: hospital.id,
        bloodGroup: input.bloodGroup,
        units: input.units,
        component: input.component,
        slipId: input.slipId,
        transcript: input.transcript,
        language: input.language,
        attendantPhone: input.attendantPhone,
        status: "pending_verification",
        verification: "pending",
        locationCheck,
        funnel: { groupInCity: 0, within5km: 0, eligible: 0, alerted: 0 },
        confirmedCount: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
        closedAt: null,
      };

      requests.set(req.id, req);
      logActivity(
        hospital.id,
        "request_created",
        `Request ${req.code} created for ${req.units} unit(s) ${req.bloodGroup}`,
        req,
      );

      // Auto-verify is enabled by default in contract
      logActivity(hospital.id, "request_verified", `Request ${req.code} verified`, req);
      dispatchRequest(req);
      emitRequestUpdated(req);

      return toRequestDTO(req);
    },

    async listRequests(hospitalSlug) {
      const hospital = requireHospitalBySlug(hospitalSlug);
      return Array.from(requests.values())
        .filter((r) => r.hospitalId === hospital.id)
        .reverse()
        .map(toRequestDTO);
    },

    async getRequest(id) {
      return toRequestDTO(requireRequest(id));
    },

    async verifyRequest(id) {
      const req = requireRequest(id);
      if (req.status !== "pending_verification") {
        throw new ApiClientError(409, "INVALID_STATE", `Cannot verify request in state ${req.status}`);
      }
      logActivity(req.hospitalId, "request_verified", `Request ${req.code} verified`, req);
      dispatchRequest(req);
      emitRequestUpdated(req);
      return toRequestDTO(req);
    },

    async rejectRequest(id) {
      const req = requireRequest(id);
      if (req.status !== "pending_verification") {
        throw new ApiClientError(409, "INVALID_STATE", `Cannot reject request in state ${req.status}`);
      }
      const nowIso = new Date().toISOString();
      req.status = "rejected";
      req.verification = "rejected";
      req.updatedAt = nowIso;
      req.closedAt = nowIso;
      logActivity(req.hospitalId, "request_rejected", `Request ${req.code} rejected`, req);
      emitRequestUpdated(req);
      return toRequestDTO(req);
    },

    async cancelRequest(id) {
      const req = requireRequest(id);
      if (!isOpenStatus(req.status)) {
        throw new ApiClientError(409, "INVALID_STATE", `Cannot cancel request in state ${req.status}`);
      }
      const nowIso = new Date().toISOString();
      req.status = "cancelled";
      req.updatedAt = nowIso;
      req.closedAt = nowIso;
      const cancelled = cancelSentAlertsForRequest(req.id);
      clearAcceptedDonorsForRequest(req.id);
      logActivity(req.hospitalId, "request_cancelled", `Request ${req.code} cancelled`, req);
      for (const a of cancelled) {
        emitAlertUpdated(a);
      }
      emitRequestUpdated(req);
      return toRequestDTO(req);
    },

    async closeRequest(id) {
      const req = requireRequest(id);
      if (!isOpenStatus(req.status)) {
        throw new ApiClientError(409, "INVALID_STATE", `Cannot close request in state ${req.status}`);
      }
      const nowIso = new Date().toISOString();
      req.status = "completed";
      req.updatedAt = nowIso;
      req.closedAt = nowIso;
      const cancelled = cancelSentAlertsForRequest(req.id);
      clearAcceptedDonorsForRequest(req.id);
      logActivity(req.hospitalId, "request_completed", `Request ${req.code} closed`, req);
      for (const a of cancelled) {
        emitAlertUpdated(a);
      }
      emitRequestUpdated(req);
      return toRequestDTO(req);
    },

    async setAttendantPhone(id, attendantPhone) {
      const parsed = AttendantPhoneBodySchema.safeParse({ attendantPhone });
      if (!parsed.success) {
        throw new ApiClientError(
          400,
          "VALIDATION_ERROR",
          parsed.error.issues[0]?.message ?? "Invalid attendant phone",
        );
      }
      const req = requireRequest(id);
      if (req.status === "completed" || req.status === "cancelled" || req.status === "rejected") {
        throw new ApiClientError(409, "INVALID_STATE", `Cannot update phone for ${req.status} request`);
      }
      req.attendantPhone = parsed.data.attendantPhone;
      req.updatedAt = new Date().toISOString();
      emitRequestUpdated(req);
      for (const alert of alerts.values()) {
        if (alert.requestId === req.id && alert.status === "accepted") {
          emitAlertUpdated(alert);
        }
      }
      return toRequestDTO(req);
    },

    async setAlertProgress(alertId, progress) {
      const parsed = ProgressBodySchema.safeParse({ progress });
      if (!parsed.success) {
        throw new ApiClientError(
          400,
          "VALIDATION_ERROR",
          parsed.error.issues[0]?.message ?? "Invalid progress",
        );
      }
      const alert = requireAlert(alertId);
      if (alert.status !== "accepted") {
        throw new ApiClientError(409, "INVALID_STATE", "Progress only allowed on accepted alerts");
      }
      const req = requireRequest(alert.requestId);
      const donor = donors.get(alert.donorId)!;
      const now = Date.now();
      const nowIso = new Date(now).toISOString();

      alert.progress = parsed.data.progress;
      alert.updatedAt = now;
      req.updatedAt = nowIso;

      if (parsed.data.progress === "arrived") {
        logActivity(req.hospitalId, "donor_arrived", `${donor.name} arrived for ${req.code}`, req);
      } else {
        donor.lastDonatedAt = now;
        logActivity(req.hospitalId, "donor_donated", `${donor.name} donated for ${req.code}`, req);

        if (req.status === "fulfilled") {
          const acceptedAlerts = Array.from(alerts.values()).filter(
            (a) => a.requestId === req.id && a.status === "accepted",
          );
          if (acceptedAlerts.length > 0 && acceptedAlerts.every((a) => a.progress === "donated")) {
            req.status = "completed";
            req.closedAt = nowIso;
            clearAcceptedDonorsForRequest(req.id);
            logActivity(req.hospitalId, "request_completed", `Request ${req.code} completed`, req);
          }
        }
      }

      emitAlertUpdated(alert);
      emitRequestUpdated(req);
      return toRequestDTO(req);
    },

    async getAlert(alertId) {
      return toDonorAlertDTO(requireAlert(alertId));
    },

    async respondToAlert(alertId, response) {
      return respondToAlertInternal(alertId, response);
    },

    async listDonors(q) {
      const hospital = q?.hospitalSlug ? requireHospitalBySlug(q.hospitalSlug) : null;
      const now = Date.now();
      const list = Array.from(donors.values())
        .filter((d) => (!q?.bloodGroup ? true : d.bloodGroup === q.bloodGroup))
        .map((d): DonorDTO => {
          const { eligible, eligibleOn } = isDonorEligibleAt(d, now);
          return {
            id: d.id,
            name: d.name,
            bloodGroup: d.bloodGroup,
            phoneMasked: maskPhone(d.phone),
            language: d.language,
            lastDonatedAt: d.lastDonatedAt === null ? null : new Date(d.lastDonatedAt).toISOString(),
            eligible,
            eligibleOn,
            distanceKm: hospital ? distanceToHospitalKm(d, hospital) : null,
            busy: d.activeRequestId !== null,
            joinedVia: d.joinedVia,
          };
        });

      if (hospital) {
        list.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
      }
      return list;
    },

    async joinDonor(body) {
      const parsed = JoinDonorBodySchema.safeParse(body);
      if (!parsed.success) {
        throw new ApiClientError(
          400,
          "VALIDATION_ERROR",
          parsed.error.issues[0]?.message ?? "Invalid donor body",
        );
      }
      const input = parsed.data;
      const existing = Array.from(donors.values()).find((d) => d.phone === input.phone);
      if (existing) {
        throw new ApiClientError(409, "DUPLICATE_DONOR", "A donor with this phone number already exists");
      }

      const now = Date.now();
      let lastDonatedAt: number | null;
      switch (input.lastDonated) {
        case "never":
          lastDonatedAt = null;
          break;
        case "lt3m":
          lastDonatedAt = now - 45 * DAY_MS;
          break;
        case "3to6m":
          lastDonatedAt = now - 135 * DAY_MS;
          break;
        case "gt6m":
          lastDonatedAt = now - 200 * DAY_MS;
          break;
      }

      const donor: InternalDonor = {
        id: nextId("donor"),
        name: input.name,
        phone: input.phone,
        bloodGroup: input.bloodGroup,
        location: input.location,
        distanceFromMyHospitalKm: null,
        lastDonatedAt,
        language: input.language,
        declinedUntil: null,
        activeRequestId: null,
        joinedVia: "join",
      };
      donors.set(donor.id, donor);

      // Log donor_joined to the nearest hospital (or first hospital)
      const firstHospital = Array.from(hospitals.values())[0];
      if (firstHospital) {
        logActivity(
          firstHospital.id,
          "donor_joined",
          `${donor.name} (${donor.bloodGroup}) joined as a donor`,
          null,
        );
      }

      const { eligible, eligibleOn } = isDonorEligibleAt(donor, now);
      return {
        donor: {
          id: donor.id,
          name: donor.name,
          bloodGroup: donor.bloodGroup,
          phoneMasked: maskPhone(donor.phone),
          language: donor.language,
          lastDonatedAt: donor.lastDonatedAt === null ? null : new Date(donor.lastDonatedAt).toISOString(),
          eligible,
          eligibleOn,
          distanceKm: null,
          busy: false,
          joinedVia: "join",
        },
      };
    },

    async listActivity(q) {
      const hospital = requireHospitalBySlug(q.hospitalSlug);
      const limit = q.limit ?? 50;
      return activities
        .filter((a) => a.hospitalId === hospital.id && (!q.requestId || a.requestId === q.requestId))
        .slice(0, limit)
        .map(({ hospitalId: _hospitalId, ...rest }) => rest);
    },

    async resetDemo() {
      seedState();
      return { ok: true };
    },

    subscribe(room, handlers) {
      let set = subscribers.get(room);
      if (!set) {
        set = new Set();
        subscribers.set(room, set);
      }
      set.add(handlers);
      return () => {
        set?.delete(handlers);
        if (set && set.size === 0) {
          subscribers.delete(room);
        }
      };
    },
  };
}
