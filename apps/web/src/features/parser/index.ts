import { REQUIRED_FIELDS, type ParseResult, type RequestFields, type RequiredField } from "../types";
import { extractBloodGroup } from "./bloodGroup";
import { extractComponent, inferWholeBlood } from "./component";
import { detectLanguage } from "./language";
import { normalize, tokenize } from "./normalize";
import { extractPhone, parsePhone } from "./phone";
import { extractSlip } from "./slip";
import { extractUnits } from "./units";
import { parseFieldChoice } from "./fieldChoice";
import { parseForField } from "./parseForField";
import { phoneticKey } from "./phonetic";
import { parseYesNo } from "./yesNo";

export { detectLanguage, normalize, parseFieldChoice, parseForField, parsePhone, parseYesNo, phoneticKey };

/** Parse a blood request utterance into structured fields, missing/ambiguous lists, phone, and language. */
export function parseRequest(text: string): ParseResult {
  const language = detectLanguage(text);
  const tokens = tokenize(normalize(text));

  const phoneResult = extractPhone(tokens);
  const groupResult = extractBloodGroup(tokens);
  const slipResult = extractSlip(tokens, phoneResult.consumedIndices, groupResult.bloodGroupStarts);

  const consumedForUnits = new Set<number>(phoneResult.consumedIndices);
  for (const idx of slipResult.consumedIndices) {
    consumedForUnits.add(idx);
  }

  const unitsResult = extractUnits(tokens, consumedForUnits, groupResult.bloodGroupStarts);

  const consumedForComponent = new Set<number>(consumedForUnits);
  for (const idx of groupResult.consumedIndices) {
    consumedForComponent.add(idx);
  }
  for (const idx of unitsResult.consumedIndices) {
    consumedForComponent.add(idx);
  }

  const component = extractComponent(tokens, consumedForComponent) ??
    // only once the group itself is clear ("O group ka blood chahiye" still gets asked)
    (groupResult.bloodGroup !== undefined ? inferWholeBlood(tokens, consumedForComponent) : undefined);

  const fields: Partial<RequestFields> = {};
  if (groupResult.bloodGroup !== undefined) fields.bloodGroup = groupResult.bloodGroup;
  if (unitsResult.units !== undefined) fields.units = unitsResult.units;
  if (component !== undefined) fields.component = component;
  if (slipResult.slipId !== undefined) fields.slipId = slipResult.slipId;

  const isAmbiguous: Record<RequiredField, boolean> = {
    bloodGroup: groupResult.ambiguous && fields.bloodGroup === undefined,
    units: unitsResult.ambiguous && fields.units === undefined,
    component: false,
    slipId: slipResult.ambiguous && fields.slipId === undefined,
  };

  const missing: RequiredField[] = [];
  const ambiguous: RequiredField[] = [];

  for (const field of REQUIRED_FIELDS) {
    if (fields[field] !== undefined) continue;
    if (isAmbiguous[field]) {
      ambiguous.push(field);
    } else {
      missing.push(field);
    }
  }

  const result: ParseResult = {
    fields,
    missing,
    ambiguous,
    language,
  };

  if (phoneResult.phone !== undefined) {
    result.phone = phoneResult.phone;
  }

  return result;
}
