import type {
  AlertSummaryDTO,
  BloodGroup,
  RequestDTO,
  RequestStatus,
  CreateRequestBody,
} from "@app/shared";

/** Visual tone of a status chip. Maps to CSS modifier classes `cn-chip--<tone>`. */
export type ChipTone = "wait" | "alert" | "done" | "closed";

export type StatusInfo = { label: string; tone: ChipTone };

const STATUS_INFO: Record<RequestStatus, StatusInfo> = {
  pending_verification: { label: "Waiting for slip check", tone: "wait" },
  alerting: { label: "Alerting donors", tone: "alert" },
  fulfilled: { label: "Donors confirmed", tone: "done" },
  completed: { label: "Done", tone: "done" },
  rejected: { label: "Rejected", tone: "closed" },
  cancelled: { label: "Cancelled", tone: "closed" },
};

export function statusInfo(status: RequestStatus): StatusInfo {
  return STATUS_INFO[status];
}

/** Real minus sign for the blood group glyph: "O-" -> "O−". */
export function bloodGlyph(group: BloodGroup): string {
  return group.replace("-", "−");
}

/** Only pending-verification requests show the "Verify slip" button. */
export function canVerify(request: RequestDTO): boolean {
  return request.status === "pending_verification";
}

/** Newest first by createdAt (ISO strings sort lexically in UTC). */
export function sortNewestFirst(requests: RequestDTO[]): RequestDTO[] {
  return [...requests].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
}

/** Replace a request by id (or insert it), keeping newest-first order. */
export function upsertRequest(list: RequestDTO[], dto: RequestDTO): RequestDTO[] {
  const exists = list.some((r) => r.id === dto.id);
  const next = exists ? list.map((r) => (r.id === dto.id ? dto : r)) : [dto, ...list];
  return sortNewestFirst(next);
}

export type FunnelCounts = { alerted: number; accepted: number; declined: number };

/** Funnel numbers for a card, taken from the alerts the request currently has. */
export function funnelCounts(request: RequestDTO): FunnelCounts {
  let accepted = 0;
  let declined = 0;
  for (const a of request.alerts) {
    if (a.status === "accepted") accepted += 1;
    else if (a.status === "declined") declined += 1;
  }
  return { alerted: request.alerts.length, accepted, declined };
}

/** Donor names stay masked (initials + dots) until the donor has accepted. */
export function maskName(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((part) => `${part.charAt(0)}•••`)
    .join(" ");
}

export function alertStatusLabel(alert: AlertSummaryDTO): string {
  switch (alert.status) {
    case "sent":
      return alert.callPlacedAt ? "Voice call placed" : "WhatsApp sent";
    case "accepted":
      return alert.progress === "donated"
        ? "Donated"
        : alert.progress === "arrived"
          ? "Arrived"
          : "Said yes";
    case "declined":
      return "Said no";
    case "cancelled":
      return "Closed";
  }
}

/** "just now", "3 min ago", "2 h ago", "1 d ago". `nowMs` is passed in so the UI can tick. */
export function timeAgo(iso: string, nowMs: number): string {
  const diffMs = Math.max(0, nowMs - new Date(iso).getTime());
  const min = Math.floor(diffMs / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

export function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

export function componentLabel(component: RequestDTO["component"]): string {
  switch (component) {
    case "whole_blood":
      return "Whole blood";
    case "platelets":
      return "Platelets";
    case "plasma":
      return "Plasma";
  }
}

/** Body for the mock-only "Simulate request" button. Slip is random 6 digits. */
export function simulatedRequestBody(hospitalSlug: string, slipId: string): CreateRequestBody {
  return {
    hospitalSlug,
    bloodGroup: "O-",
    units: 2,
    component: "platelets",
    slipId,
    transcript: "Simulated request from the blood bank console",
    language: "hi",
    attendantPhone: null,
    location: null,
    demoMode: true,
  };
}

export function randomSlipId(): string {
  return String(100_000 + Math.floor(Math.random() * 900_000));
}
