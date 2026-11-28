import type { RequiredField } from "../types";
import { normalize, tokenize } from "./normalize";

const BLOOD_GROUP_PHRASES: ReadonlySet<string> = new Set([
  "blood group",
  "ब्लड ग्रुप",
  "બ્લડ ગ્રુપ",
]);

const WHOLE_BLOOD_PHRASES: ReadonlySet<string> = new Set([
  "whole blood",
  "full blood",
]);

const SLIP_PHRASES: ReadonlySet<string> = new Set([
  "slip number",
  "parchi number",
]);

const COMPONENT_WORDS: ReadonlySet<string> = new Set([
  "component",
  "platelets",
  "platelet",
  "platlets",
  "plasma",
  "whole",
  "प्लेटलेट्स",
  "प्लाज्मा",
  "પ્લેટલેટ્સ",
  "પ્લાઝમા",
]);

const BLOOD_GROUP_WORDS: ReadonlySet<string> = new Set([
  "group",
  "blood",
  "ग्रुप",
  "ब्लड",
  "ગ્રુપ",
  "બ્લડ",
]);

const UNITS_WORDS: ReadonlySet<string> = new Set([
  "unit",
  "units",
  "bottle",
  "bottles",
  "bag",
  "bags",
  "यूनिट",
  "युनिट",
  "बोतल",
  "बाटली",
  "बाटल्या",
  "યુનિટ",
  "બોટલ",
]);

const SLIP_WORDS: ReadonlySet<string> = new Set([
  "slip",
  "parchi",
  "receipt",
  "number",
  "स्लिप",
  "पर्ची",
  "नंबर",
  "સ્લિપ",
]);

/** Identify which request field the user wants to edit, or null if unclear. */
export function parseFieldChoice(text: string): RequiredField | null {
  const tokens = tokenize(normalize(text));

  for (let i = 0; i < tokens.length - 1; i++) {
    const pair = `${tokens[i]} ${tokens[i + 1]}`;
    if (BLOOD_GROUP_PHRASES.has(pair)) return "bloodGroup";
    if (WHOLE_BLOOD_PHRASES.has(pair)) return "component";
    if (SLIP_PHRASES.has(pair)) return "slipId";
  }

  for (const token of tokens) {
    if (COMPONENT_WORDS.has(token)) return "component";
    if (BLOOD_GROUP_WORDS.has(token)) return "bloodGroup";
    if (UNITS_WORDS.has(token)) return "units";
    if (SLIP_WORDS.has(token)) return "slipId";
  }

  return null;
}
