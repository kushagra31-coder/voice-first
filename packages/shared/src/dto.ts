import type {
  ActivityType,
  AlertStatus,
  BloodGroup,
  Component,
  DonorProgress,
  ErrorCode,
  IntegrationStatus,
  Language,
  LocationCheck,
  RequestStatus,
  Verification,
} from "./enums";

/** All dates are ISO 8601 strings. All ids are strings (never `_id`). See docs/CONTRACT.md §3. */
export type ISODate = string;
export type LatLng = { lat: number; lng: number };

export type HospitalDTO = {
  id: string;
  slug: string;
  name: string;
  city: string;
  address: string;
  location: LatLng;
  bloodBankPhone: string;
  mapsUrl: string;
};

export type NearestHospitalDTO = { hospital: HospitalDTO | null; distanceM: number | null };

export type Funnel = { groupInCity: number; within5km: number; eligible: number; alerted: number };

export type AlertSummaryDTO = {
  id: string;
  donor: { id: string; name: string; bloodGroup: BloodGroup; language: Language };
  distanceKm: number;
  etaMinutes: number;
  status: AlertStatus;
  progress: DonorProgress;
  /** Full number only when status === "accepted", else null. */
  phone: string | null;
  phoneMasked: string;
  channel: "whatsapp";
  simulated: boolean;
  callPlacedAt: ISODate | null;
  respondedAt: ISODate | null;
};

export type RequestDTO = {
  id: string;
  code: string;
  hospital: { id: string; slug: string; name: string };
  bloodGroup: BloodGroup;
  units: number;
  component: Component;
  slipId: string;
  transcript: string;
  language: Language;
  attendantPhoneMasked: string | null;
  status: RequestStatus;
  verification: Verification;
  locationCheck: LocationCheck;
  funnel: Funnel;
  confirmedCount: number;
  /** Sorted by distanceKm ascending. */
  alerts: AlertSummaryDTO[];
  createdAt: ISODate;
  updatedAt: ISODate;
  closedAt: ISODate | null;
};

export type DonorAlertDTO = {
  id: string;
  status: AlertStatus;
  progress: DonorProgress;
  donor: { name: string; language: Language };
  request: { code: string; bloodGroup: BloodGroup; units: number; component: Component; status: RequestStatus };
  hospital: { name: string; address: string; mapsUrl: string; bloodBankPhone: string };
  distanceKm: number;
  etaMinutes: number;
  /** Only after acceptance: attendant's phone, or the blood bank phone as fallback. Otherwise null. */
  attendantPhone: string | null;
};

export type DonorDTO = {
  id: string;
  name: string;
  bloodGroup: BloodGroup;
  phoneMasked: string;
  language: Language;
  lastDonatedAt: ISODate | null;
  eligible: boolean;
  eligibleOn: ISODate | null;
  distanceKm: number | null;
  busy: boolean;
  joinedVia: "seed" | "join";
};

export type ActivityDTO = {
  id: string;
  type: ActivityType;
  message: string;
  requestId: string | null;
  requestCode: string | null;
  createdAt: ISODate;
};

export type StatsDTO = {
  openRequests: number;
  pendingVerification: number;
  donorsOnTheWay: number;
  unitsCollectedToday: number;
};

export type ConfigDTO = {
  demoMode: boolean;
  autoVerify: boolean;
  autoAccept: boolean;
  callFallbackSeconds: number;
  integrations: { whatsapp: IntegrationStatus; voiceCall: IntegrationStatus; sarvam: IntegrationStatus };
};

export type HealthDTO = { ok: boolean; db: "up" | "down" };

export type ApiError = { error: { code: ErrorCode; message: string } };

/** Socket.io events — see docs/CONTRACT.md §7. */
export type SocketRoom = `request:${string}` | `hospital:${string}` | `alert:${string}`;

export interface ServerToClientEvents {
  "request:updated": (dto: RequestDTO) => void;
  "alert:updated": (dto: DonorAlertDTO) => void;
  "activity:new": (dto: ActivityDTO) => void;
}

export interface ClientToServerEvents {
  subscribe: (payload: { room: SocketRoom }) => void;
  unsubscribe: (payload: { room: SocketRoom }) => void;
}
