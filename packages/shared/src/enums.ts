export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const COMPONENTS = ["whole_blood", "platelets", "plasma"] as const;
export type Component = (typeof COMPONENTS)[number];

export const LANGUAGES = ["hi", "mr", "gu", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

export const REQUEST_STATUSES = [
  "pending_verification",
  "alerting",
  "fulfilled",
  "completed",
  "rejected",
  "cancelled",
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

/** Statuses that still count as "open" (block duplicate slips, show in console). */
export const OPEN_REQUEST_STATUSES = ["pending_verification", "alerting", "fulfilled"] as const satisfies readonly RequestStatus[];

export const VERIFICATIONS = ["pending", "verified", "rejected"] as const;
export type Verification = (typeof VERIFICATIONS)[number];

export const LOCATION_CHECKS = ["matched", "demo_bypass", "manual"] as const;
export type LocationCheck = (typeof LOCATION_CHECKS)[number];

export const ALERT_STATUSES = ["sent", "accepted", "declined", "cancelled"] as const;
export type AlertStatus = (typeof ALERT_STATUSES)[number];

export const DONOR_PROGRESS = ["none", "arrived", "donated"] as const;
export type DonorProgress = (typeof DONOR_PROGRESS)[number];

export const LAST_DONATED = ["never", "lt3m", "3to6m", "gt6m"] as const;
export type LastDonated = (typeof LAST_DONATED)[number];

export const ACTIVITY_TYPES = [
  "request_created",
  "request_verified",
  "request_rejected",
  "alert_sent",
  "call_placed",
  "donor_accepted",
  "donor_declined",
  "request_fulfilled",
  "donor_arrived",
  "donor_donated",
  "request_completed",
  "request_cancelled",
  "no_donors",
  "donor_joined",
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const ERROR_CODES = [
  "VALIDATION_ERROR",
  "NOT_FOUND",
  "DUPLICATE_REQUEST",
  "DUPLICATE_DONOR",
  "INVALID_STATE",
  "LOCATION_MISMATCH",
  "INTERNAL",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export const INTEGRATION_STATUSES = ["live", "key not set"] as const;
export type IntegrationStatus = (typeof INTEGRATION_STATUSES)[number];
