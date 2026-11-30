import type { BloodGroup, HospitalDTO, RequestDTO } from "@app/shared";
import { parseForField, parseRequest } from "../parser";
import {
  REQUIRED_FIELDS,
  type AttendantContext,
  type Prompt,
  type PromptKey,
  type RequestFields,
  type ParseResult,
  type RequiredField,
} from "../types";

const LOW_CONFIDENCE_THRESHOLD = 0.75;

export function nextPrompt(
  prev: Prompt | null,
  key: PromptKey,
  params?: Record<string, string | number>,
): Prompt {
  const id = (prev?.id ?? 0) + 1;
  return params === undefined ? { key, id } : { key, params, id };
}

export function askPromptKey(field: RequiredField): PromptKey {
  switch (field) {
    case "bloodGroup":
      return "ask_bloodGroup";
    case "units":
      return "ask_units";
    case "component":
      return "ask_component";
    case "slipId":
      return "ask_slipId";
  }
}

export function appendTranscript(prev: string, text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return prev;
  return prev ? `${prev} | ${trimmed}` : trimmed;
}

export function isLowConfidence(confidence?: number): boolean {
  return confidence !== undefined && confidence > 0 && confidence < LOW_CONFIDENCE_THRESHOLD;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function matchHospital(hospitals: HospitalDTO[], text: string): HospitalDTO | null {
  const lowerText = text.toLowerCase();
  for (const hospital of hospitals) {
    const core = hospital.name
      .replace(/\bhospital\b/gi, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
    if (!core) continue;
    const pattern = new RegExp(`(?:^|\\W)${escapeRegExp(core)}(?:$|\\W)`, "i");
    if (pattern.test(lowerText)) {
      return hospital;
    }
  }
  return null;
}

export function mergeFields(
  current: Partial<RequestFields>,
  incoming: Partial<RequestFields>,
): Partial<RequestFields> {
  const next: Partial<RequestFields> = { ...current };
  if (incoming.bloodGroup !== undefined) next.bloodGroup = incoming.bloodGroup;
  if (incoming.units !== undefined) next.units = incoming.units;
  if (incoming.component !== undefined) next.component = incoming.component;
  if (incoming.slipId !== undefined) next.slipId = incoming.slipId;
  return next;
}

export function clearField(
  fields: Partial<RequestFields>,
  field: RequiredField,
): Partial<RequestFields> {
  const next: Partial<RequestFields> = { ...fields };
  delete next[field];
  return next;
}

export function computeNextField(
  fields: Partial<RequestFields>,
  ambiguous: readonly RequiredField[],
): RequiredField | null {
  for (const field of REQUIRED_FIELDS) {
    if (fields[field] === undefined && ambiguous.includes(field)) {
      return field;
    }
  }
  for (const field of REQUIRED_FIELDS) {
    if (fields[field] === undefined) {
      return field;
    }
  }
  return null;
}

export function buildConfirmParams(
  fields: Partial<RequestFields>,
  hospital: HospitalDTO | null,
): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  if (fields.bloodGroup !== undefined) params.bloodGroup = fields.bloodGroup;
  if (fields.units !== undefined) params.units = fields.units;
  if (fields.component !== undefined) params.component = fields.component;
  if (fields.slipId !== undefined) params.slipId = fields.slipId;
  if (hospital !== null) params.hospital = hospital.name;
  return params;
}

export function toRequestFields(fields: Partial<RequestFields>): RequestFields {
  const { bloodGroup, units, component, slipId } = fields;
  if (
    bloodGroup === undefined ||
    units === undefined ||
    component === undefined ||
    slipId === undefined
  ) {
    throw new Error("Incomplete request fields");
  }
  return { bloodGroup, units, component, slipId };
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export type FailureKind = "noise" | "notUnderstood";

export function applyFailure(
  context: AttendantContext,
  transcriptText?: string,
  kind: FailureKind = "noise",
): Partial<AttendantContext> {
  const failures = context.failures + 1;
  const update: Partial<AttendantContext> = {
    failures,
    showTapGrid: context.showTapGrid || failures >= 2,
    prompt:
      kind === "notUnderstood"
        ? nextPrompt(context.prompt, "notUnderstood", { field: context.askField ?? "" })
        : nextPrompt(context.prompt, "noise"),
  };
  if (transcriptText !== undefined) {
    update.transcript = appendTranscript(context.transcript, transcriptText);
  }
  return update;
}

/**
 * Parse an utterance in context: full parse first; if we just asked for a specific field and the
 * full parse did not find it, retry leniently for that one field (e.g. "plate" after "platelets or plasma?").
 */
export function parseUtterance(context: Pick<AttendantContext, "askField">, text: string): ParseResult {
  const parsed = parseRequest(text);
  const f = context.askField;
  if (f === null || parsed.fields[f] !== undefined) return parsed;
  const lenient = parseForField(text, f);
  if (lenient[f] === undefined) return parsed;
  return {
    ...parsed,
    fields: { ...parsed.fields, ...lenient },
    missing: parsed.missing.filter((m) => m !== f),
    ambiguous: parsed.ambiguous.filter((m) => m !== f),
  };
}

export function isLowConfidenceTranscript(confidence?: number): boolean {
  return isLowConfidence(confidence);
}

/**
 * Low recognition confidence (0 < c < 0.75) normally means "re-ask". But a sentence that already gives every
 * field at c >= 0.5 is accepted: the Confirm screen reads it back and the attendant can fix a word.
 */
export function isRejectedLowConfidence(context: AttendantContext, text: string, confidence?: number): boolean {
  if (!isLowConfidence(confidence)) return false;
  if ((confidence ?? 0) < 0.5) return true;
  const merged = mergeFields(context.fields, parseUtterance(context, text).fields);
  return computeNextField(merged, []) !== null;
}

export function isUnparseableTranscript(context: AttendantContext, text: string): boolean {
  const parsed = parseUtterance(context, text);
  return Object.keys(parsed.fields).length === 0 && parsed.ambiguous.length === 0;
}

/** Choose the speech-to-text alternative that yields the most usable fields (first one wins ties). */
export function pickBestAlternative(context: AttendantContext, alternatives: string[]): string {
  let best = alternatives[0] ?? "";
  let bestScore = -1;
  for (const alt of alternatives) {
    const p = parseUtterance(context, alt);
    const score =
      Object.keys(p.fields).length * 2 +
      p.ambiguous.length +
      (context.askField !== null && p.fields[context.askField] !== undefined ? 3 : 0);
    if (score > bestScore) {
      best = alt;
      bestScore = score;
    }
  }
  return best;
}

export function hasNextFieldAfterTranscript(context: AttendantContext, text: string): boolean {
  const parsed = parseUtterance(context, text);
  const merged = mergeFields(context.fields, parsed.fields);
  return computeNextField(merged, parsed.ambiguous) !== null;
}

export function applySuccessfulTranscript(
  context: AttendantContext,
  text: string,
): Partial<AttendantContext> {
  const parsed = parseUtterance(context, text);
  const merged = mergeFields(context.fields, parsed.fields);
  const isFirstSuccessfulParse =
    Object.keys(context.fields).length === 0 && context.askField === null;
  const nextField = computeNextField(merged, parsed.ambiguous);

  return {
    failures: 0,
    fields: merged,
    language: isFirstSuccessfulParse ? parsed.language : context.language,
    transcript: appendTranscript(context.transcript, text),
    askField: nextField,
    prompt:
      nextField !== null
        ? nextPrompt(context.prompt, askPromptKey(nextField))
        : nextPrompt(context.prompt, "confirm", buildConfirmParams(merged, context.hospital)),
  };
}

export function applyTapGroup(
  context: AttendantContext,
  bloodGroup: BloodGroup,
): Partial<AttendantContext> {
  const merged = mergeFields(context.fields, { bloodGroup });
  const nextField = computeNextField(merged, []);

  return {
    failures: 0,
    fields: merged,
    askField: nextField,
    prompt:
      nextField !== null
        ? nextPrompt(context.prompt, askPromptKey(nextField))
        : nextPrompt(context.prompt, "confirm", buildConfirmParams(merged, context.hospital)),
  };
}

export function isClosingStatus(status: RequestDTO["status"]): boolean {
  return status === "fulfilled" || status === "completed";
}

export function applyRequestUpdate(
  context: AttendantContext,
  request: RequestDTO,
): Partial<AttendantContext> {
  const accepted = request.alerts.filter((alert) => alert.status === "accepted");
  if (accepted.length > context.announcedAccepted) {
    const nextAlert = accepted[context.announcedAccepted];
    if (nextAlert !== undefined) {
      return {
        request,
        announcedAccepted: accepted.length,
        prompt: nextPrompt(context.prompt, "donorAccepted", {
          name: nextAlert.donor.name,
          eta: nextAlert.etaMinutes,
          confirmed: request.confirmedCount,
          units: request.units,
        }),
      };
    }
  }
  return { request };
}
