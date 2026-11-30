import type { BloodGroup, Component } from "@app/shared";
import type { RequestFields } from "../types";
import { formatBloodGroupSymbol } from "./viewModel";

/** The four values on the Confirming sentence. Each one can be tapped and changed. */
export type EditField = "units" | "bloodGroup" | "component" | "slipId";

/** Shown in place of a value that is not set yet. */
export const MISSING = "—";

/** The units wheel and the units check both use this list. */
export const UNIT_OPTIONS: readonly number[] = [1, 2, 3, 4, 5, 6];

const SLIP_PATTERN = /^\d{4,6}$/;
const SLIP_MAX_LENGTH = 6;

export const FIELD_NAMES: Record<EditField, string> = {
  units: "Units",
  bloodGroup: "Blood group",
  component: "Component",
  slipId: "Slip number",
};

/** "A positive" / "O negative", as spoken in the sentence. */
export function bloodGroupLabel(g: BloodGroup): string {
  return g.replace("+", " positive").replace("-", " negative");
}

/** "whole blood" / "platelets" / "plasma", as spoken in the sentence. */
export function componentLabel(c: Component): string {
  return c.replace("_", " ");
}

/** "Whole blood" / "Platelets" / "Plasma", for tiles and the ticket line. */
export function componentTitle(c: Component): string {
  const label = componentLabel(c);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** "1 unit", "2 units", ... */
export function unitsPhrase(units: number): string {
  return units === 1 ? "1 unit" : `${units} units`;
}

/** Slip numbers are 4 to 6 digits (same rule the attendant has always used). */
export function isValidSlip(slip: string): boolean {
  return SLIP_PATTERN.test(slip);
}

/** Digits only, at most six. Keeps the one real input in line with the cells. */
export function slipDraftDigits(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, SLIP_MAX_LENGTH);
}

/** The plain value for a field, or null when it is not set. Used for aria labels. */
export function fieldValueText(field: EditField, fields: Partial<RequestFields>): string | null {
  switch (field) {
    case "units":
      return fields.units === undefined ? null : String(fields.units);
    case "bloodGroup":
      return fields.bloodGroup === undefined ? null : bloodGroupLabel(fields.bloodGroup);
    case "component":
      return fields.component === undefined ? null : componentLabel(fields.component);
    case "slipId":
      return fields.slipId ? fields.slipId : null;
  }
}

/** The word in the grey sentence: "2 units", "A negative", "plasma", "8231", or the dash. */
export function sentenceWord(field: EditField, fields: Partial<RequestFields>): string {
  if (field === "units" && fields.units !== undefined) return unitsPhrase(fields.units);
  return fieldValueText(field, fields) ?? MISSING;
}

/** Accessible name for a sentence word, e.g. "Units: 2, change". */
export function fieldAriaLabel(field: EditField, fields: Partial<RequestFields>): string {
  return `${FIELD_NAMES[field]}: ${fieldValueText(field, fields) ?? "not set"}, change`;
}

/** The big glyph on the request ticket: "A−", "O+", or the dash. */
export function ticketGlyph(fields: Partial<RequestFields>): string {
  return fields.bloodGroup === undefined ? MISSING : formatBloodGroupSymbol(fields.bloodGroup);
}

/** The three parts of the ticket line, so each one can re-blur on its own when it changes. */
export function ticketParts(fields: Partial<RequestFields>): { units: string; component: string; slip: string } {
  return {
    units: fields.units === undefined ? MISSING : unitsPhrase(fields.units),
    component: fields.component === undefined ? MISSING : componentTitle(fields.component),
    slip: `Slip ${fields.slipId ? fields.slipId : MISSING}`,
  };
}

/** The line under the glyph on the request ticket: "2 units · Plasma · Slip 8231". */
export function ticketLine(fields: Partial<RequestFields>): string {
  const parts = ticketParts(fields);
  return [parts.units, parts.component, parts.slip].join(" · ");
}

/** Only the key for `field`, copied from `source`. */
export function fieldPatch(field: EditField, source: Partial<RequestFields>): Partial<RequestFields> {
  switch (field) {
    case "units":
      return { units: source.units };
    case "bloodGroup":
      return { bloodGroup: source.bloodGroup };
    case "component":
      return { component: source.component };
    case "slipId":
      return { slipId: source.slipId };
  }
}

/** Where a picker starts. Units default to 1 so the wheel shows the value Done would keep. */
export function editStartDraft(field: EditField, fields: Partial<RequestFields>): Partial<RequestFields> {
  if (field === "units" && fields.units === undefined) return { units: 1 };
  return fieldPatch(field, fields);
}

/** Can the draft be confirmed? Units 1 to 6, a blood group and a component chosen, slip 4 to 6 digits. */
export function isDraftValid(field: EditField, draft: Partial<RequestFields>): boolean {
  switch (field) {
    case "units":
      return draft.units !== undefined && UNIT_OPTIONS.includes(draft.units);
    case "bloodGroup":
      return draft.bloodGroup !== undefined;
    case "component":
      return draft.component !== undefined;
    case "slipId":
      return draft.slipId !== undefined && isValidSlip(draft.slipId);
  }
}

/**
 * What Done should send as SET_FIELDS: null when the draft is invalid or unchanged,
 * so Cancel and "Done without a change" both leave the request alone.
 */
export function commitPatch(
  field: EditField,
  draft: Partial<RequestFields>,
  fields: Partial<RequestFields>,
): Partial<RequestFields> | null {
  if (!isDraftValid(field, draft)) return null;
  const next = fieldPatch(field, draft);
  if (next[field] === fieldPatch(field, fields)[field]) return null;
  return next;
}
