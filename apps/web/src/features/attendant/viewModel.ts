import type { AlertSummaryDTO, BloodGroup, Component, RequestDTO, RequestStatus } from "@app/shared";
import { REQUIRED_FIELDS, type PromptKey, type RequestFields, type RequiredField } from "../types";

const COMPONENT_LABELS: Record<Component, string> = {
  whole_blood: "Whole blood",
  platelets: "Platelets",
  plasma: "Plasma",
};

const MISSING_FIELD_LABELS: Record<RequiredField, string> = {
  bloodGroup: "Blood group?",
  units: "Units?",
  component: "Component?",
  slipId: "Slip?",
};

export function formatBloodGroupSymbol(g: BloodGroup): string {
  return g.replace("-", "\u2212");
}

export function formatUnits(units: number): string {
  return units === 1 ? "1 unit" : `${units} units`;
}

/** Picks the noun form for a count: `plural(1, "donor", "donors")` is "donor". */
export function plural(count: number, singular: string, pluralForm: string): string {
  return count === 1 ? singular : pluralForm;
}

export function formatPhoneDisplay(phone: string): string {
  const match = /^\+91(\d{5})(\d{5})$/.exec(phone.trim());
  if (match) {
    return `+91 ${match[1]} ${match[2]}`;
  }
  return phone;
}

export function formatDuration(startIso: string, endIso: string | null): string | null {
  if (!endIso) return null;
  const startMs = Date.parse(startIso);
  const endMs = Date.parse(endIso);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return null;
  const diffSec = Math.round((endMs - startMs) / 1000);
  if (diffSec < 0) return null;
  if (diffSec < 60) return `${diffSec} s`;
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return secs === 0 ? `${mins} min` : `${mins} min ${secs} s`;
}

export function clarifyQuestion(field: RequiredField | null): string {
  switch (field) {
    case "bloodGroup":
      return "Which blood group?";
    case "units":
      return "How many units?";
    case "component":
      return "Whole blood, platelets or plasma?";
    case "slipId":
      return "Blood bank slip number?";
    case null:
      return "One quick question";
  }
}

export function clarifyKicker(promptKey: PromptKey | null | undefined): string {
  switch (promptKey) {
    case "noise":
      return "Too noisy \u2014 tap or speak again";
    case "notUnderstood":
      return "Didn't catch that";
    case "micDenied":
      return "Mic is off \u2014 tap an option";
    default:
      return "One quick question";
  }
}

export type ClarifySummaryChip = {
  key: RequiredField;
  label: string;
  filled: boolean;
};

export function buildClarifySummaryChips(
  fields: Partial<RequestFields>,
  askField: RequiredField | null,
): ClarifySummaryChip[] {
  const chips: ClarifySummaryChip[] = [];
  for (const field of REQUIRED_FIELDS) {
    if (field === "bloodGroup" && fields.bloodGroup !== undefined) {
      chips.push({ key: field, label: formatBloodGroupSymbol(fields.bloodGroup), filled: true });
    } else if (field === "units" && fields.units !== undefined) {
      chips.push({ key: field, label: formatUnits(fields.units), filled: true });
    } else if (field === "component" && fields.component !== undefined) {
      chips.push({ key: field, label: COMPONENT_LABELS[fields.component], filled: true });
    } else if (field === "slipId" && fields.slipId !== undefined) {
      chips.push({ key: field, label: `Slip ${fields.slipId}`, filled: true });
    } else if (field !== askField) {
      chips.push({ key: field, label: MISSING_FIELD_LABELS[field], filled: false });
    }
  }
  return chips;
}

export type AlertStatusView = {
  label: string;
  tone: "coming" | "alerted" | "declined";
};

export function alertStatusView(alert: AlertSummaryDTO): AlertStatusView {
  if (alert.status === "accepted") {
    if (alert.progress === "donated") return { label: "Donated", tone: "coming" };
    if (alert.progress === "arrived") return { label: "Arrived", tone: "coming" };
    return { label: "Coming", tone: "coming" };
  }
  if (alert.status === "sent") {
    return {
      label: alert.callPlacedAt !== null ? "Called" : "Alerted",
      tone: "alerted",
    };
  }
  if (alert.status === "declined") {
    return { label: "Declined", tone: "declined" };
  }
  return { label: "Not needed", tone: "declined" };
}

export type RadarDot = {
  id: string;
  leftPct: number;
  topPct: number;
  state: "ok" | "alerted" | "dim";
  delaySec: number;
};

export function computeRadarDots(alerts: readonly AlertSummaryDTO[]): RadarDot[] {
  return alerts.map((alert, index) => {
    const radiusRatio = Math.max(0.24, Math.min(0.88, alert.distanceKm / 5));
    const rPct = radiusRatio * 44;
    const angle = ((-55 + index * 137.5) * Math.PI) / 180;
    const leftPct = +(50 + Math.cos(angle) * rPct).toFixed(1);
    const topPct = +(50 + Math.sin(angle) * rPct).toFixed(1);
    const state =
      alert.status === "accepted"
        ? "ok"
        : alert.status === "sent"
          ? "alerted"
          : "dim";
    const delaySec = +(index * 0.5).toFixed(1);
    return { id: alert.id, leftPct, topPct, state, delaySec };
  });
}

export function dispatchSummaryLine(
  request: RequestDTO | null,
  fields: Partial<RequestFields>,
): string {
  if (request) {
    const donorWord = request.funnel.alerted === 1 ? "donor" : "donors";
    return `${formatBloodGroupSymbol(request.bloodGroup)} \u00B7 ${formatUnits(request.units)} \u00B7 ${request.funnel.alerted} ${donorWord} alerted`;
  }
  const parts: string[] = [];
  if (fields.bloodGroup !== undefined) parts.push(formatBloodGroupSymbol(fields.bloodGroup));
  if (fields.units !== undefined) parts.push(formatUnits(fields.units));
  return parts.join(" \u00B7 ");
}

export function closedHeadline(acceptedCount: number, status?: RequestStatus): string {
  if (status === "completed") return "Donation complete";
  if (acceptedCount === 1) return "1 donor on the way";
  if (acceptedCount > 1) return `${acceptedCount} donors on the way`;
  return "Request closed";
}

export function formatUnneededNote(alerts: readonly AlertSummaryDTO[]): string | null {
  const cancelled = alerts.filter((a) => a.status === "cancelled");
  if (cancelled.length === 0) return null;
  if (cancelled.length === 1) return `${cancelled[0].donor.name} was not needed.`;
  if (cancelled.length === 2) {
    return `${cancelled[0].donor.name} and ${cancelled[1].donor.name} were not needed.`;
  }
  return `${cancelled[0].donor.name} and ${cancelled.length - 1} others were not needed.`;
}

export function normalizeIndianPhone(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  }
  if (/^[6-9]\d{9}$/.test(digits)) {
    return `+91${digits}`;
  }
  return null;
}
