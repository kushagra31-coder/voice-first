// Frontend-internal contracts shared by voice (A01), parser (A02), attendant machine (A03) and api (A05).
// Owner: Adarsh. Agents must not change these types.
import type { BloodGroup, Component, HospitalDTO, Language, RequestDTO } from "@app/shared";

/** The four fields a blood request needs, in the order we ask for them. */
export const REQUIRED_FIELDS = ["bloodGroup", "units", "component", "slipId"] as const;
export type RequiredField = (typeof REQUIRED_FIELDS)[number];

export type RequestFields = {
  bloodGroup: BloodGroup;
  units: number; // 1..6
  component: Component;
  slipId: string; // 4..6 digits
};

export type ParseResult = {
  /** Only the fields found in this utterance. Later mentions win ("O positive... nahi, O negative" → O-). */
  fields: Partial<RequestFields>;
  /** Required fields not mentioned at all (and not ambiguous). Always in REQUIRED_FIELDS order. */
  missing: RequiredField[];
  /** Mentioned but unusable (blood group letter without Rh sign, units out of 1..6, slip with 7–9 digits). REQUIRED_FIELDS order. */
  ambiguous: RequiredField[];
  /** Attendant phone if a 10-digit Indian mobile was spoken, as "+91XXXXXXXXXX". */
  phone?: string;
  language: Language;
};

export type YesNo = "yes" | "no" | null;

/** Keys for everything the app says. Copy for each key + language lives in attendant/copy.ts (A04). */
export type PromptKey =
  | "welcome"
  | "askHospital"
  | "hospitalNotFound"
  | "noise"
  | "notUnderstood"
  | "micDenied"
  | "ask_bloodGroup"
  | "ask_units"
  | "ask_component"
  | "ask_slipId"
  | "confirm"
  | "sayYesNo"
  | "whatToChange"
  | "alerting"
  | "dispatchFailed"
  | "askPhone"
  | "confirmPhone"
  | "phoneSaved"
  | "phoneSkipped"
  | "donorAccepted"
  | "closed";

export type Prompt = {
  key: PromptKey;
  params?: Record<string, string | number>;
  /** Increments on every new prompt so the UI re-speaks even if the key repeats. */
  id: number;
};

export type PhoneStep = "none" | "asking" | "confirming" | "saving" | "done" | "skipped";

export type AttendantContext = {
  hospitals: HospitalDTO[];
  hospital: HospitalDTO | null;
  gpsDenied: boolean;
  location: { lat: number; lng: number } | null;
  demoMode: boolean;
  language: Language;
  fields: Partial<RequestFields>;
  /** Field currently being asked in CLARIFYING. */
  askField: RequiredField | null;
  /** Consecutive failed voice attempts (low confidence, noise, unparseable). Resets on success. */
  failures: number;
  /** True once failures >= 2 or mic denied: UI shows the blood-group tap grid. Stays true until RESET. */
  showTapGrid: boolean;
  /** All final transcripts joined with " | " (sent to the API as `transcript`). */
  transcript: string;
  prompt: Prompt | null;
  request: RequestDTO | null;
  /** Number of accepted donors already announced (to detect new acceptances). */
  announcedAccepted: number;
  phoneStep: PhoneStep;
  pendingPhone: string | null;
  error: string | null;
};

export type AttendantEvent =
  | { type: "HOSPITALS_LOADED"; hospitals: HospitalDTO[] }
  | { type: "HOSPITAL_RESOLVED"; hospital: HospitalDTO | null; gpsDenied: boolean; location: { lat: number; lng: number } | null }
  | { type: "TAP_MIC" }
  | { type: "STOP" }
  | { type: "TRANSCRIPT"; text: string; confidence?: number }
  | { type: "NOISE" }
  | { type: "STT_ERROR"; error: "not-allowed" | "no-speech" | "network" | "audio-capture" | "aborted" | "unsupported" | "other" }
  | { type: "TAP_GROUP"; bloodGroup: BloodGroup }
  | { type: "TAP_YES" }
  | { type: "TAP_NO" }
  | { type: "TAP_FIELD"; field: RequiredField }
  | { type: "TAP_PHONE"; phone: string }
  | { type: "SKIP_PHONE" }
  | { type: "REQUEST_UPDATED"; request: RequestDTO }
  | { type: "SET_FIELDS"; fields: Partial<RequestFields> }
  | { type: "SET_LANGUAGE"; language: Language }
  | { type: "RESET" };

/** Inputs for the invoked API actors (provided by A05 / tests). */
export type CreateRequestInput = {
  hospitalSlug: string;
  fields: RequestFields;
  transcript: string;
  language: Language;
  location: { lat: number; lng: number } | null;
  demoMode: boolean;
};
export type SavePhoneInput = { requestId: string; phone: string };
