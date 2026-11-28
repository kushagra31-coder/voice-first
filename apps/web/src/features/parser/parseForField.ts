import type { RequestFields, RequiredField } from "../types";
import { extractBloodGroup } from "./bloodGroup";
import { COMPONENT_FUZZY_TARGETS } from "./component";
import { normalize, tokenize } from "./normalize";
import { tokenToDigitString, tokenToNumber } from "./numbers";
import { extractPhone } from "./phone";
import { matchPhoneticKey, phoneticKey } from "./phonetic";
import { extractSlip } from "./slip";
import { extractUnits } from "./units";
import { extractComponent } from "./component";

const WHOLE_BLOOD_WORDS: ReadonlySet<string> = new Set([
  "whole",
  "होल",
  "હોલ",
  "पूरा",
  "પૂરા",
  "pura",
  "poora",
  "full",
  "फुल",
  "ફુલ",
]);

/** Filler words that sound like component prefixes ("please" ≈ "pls…"). */
const FILLER_WORDS: ReadonlySet<string> = new Set(["please", "plz", "pls", "plis", "pleez", "प्लीज", "प्लीज़", "પ્લીઝ", "plates"]);

const SAFED_WORDS: ReadonlySet<string> = new Set(["safed", "सफेद", "સફેદ"]);

function parseComponentLenient(input: string[]): Partial<RequestFields> {
  const tokens = input.filter((t) => !FILLER_WORDS.has(t));
  const exact = extractComponent(tokens);
  if (exact !== undefined) {
    return { component: exact };
  }

  for (const token of tokens) {
    if (WHOLE_BLOOD_WORDS.has(token)) {
      return { component: "whole_blood" };
    }
    if (SAFED_WORDS.has(token)) {
      return { component: "platelets" };
    }
    const key = phoneticKey(token);
    if (key.startsWith("plt") || key.startsWith("pllt")) {
      return { component: "platelets" };
    }
    if (key.startsWith("pls")) {
      return { component: "plasma" };
    }
  }

  // Distance-2 fallback only for tokens that start with the same sound ("p…"), so "hello hello" never matches.
  for (let i = 0; i < tokens.length; i++) {
    if (!phoneticKey(tokens[i] ?? "").startsWith("p")) continue;
    const singleMatch = matchPhoneticKey(phoneticKey(tokens[i]), COMPONENT_FUZZY_TARGETS, 2, 3);
    if (singleMatch !== undefined) {
      return { component: singleMatch };
    }
    if (i + 1 < tokens.length) {
      const pairMatch = matchPhoneticKey(
        phoneticKey(tokens[i] + tokens[i + 1]),
        COMPONENT_FUZZY_TARGETS,
        2,
        3,
      );
      if (pairMatch !== undefined) {
        return { component: pairMatch };
      }
    }
  }

  return {};
}

/**
 * Lenient single-field parser used when the app has just prompted the user for `field`.
 * Always returns at most that single field, or `{}`.
 */
export function parseForField(text: string, field: RequiredField): Partial<RequestFields> {
  const tokens = tokenize(normalize(text));

  if (field === "bloodGroup") {
    const { bloodGroup } = extractBloodGroup(tokens);
    return bloodGroup !== undefined ? { bloodGroup } : {};
  }

  if (field === "units") {
    const phoneResult = extractPhone(tokens);
    const groupResult = extractBloodGroup(tokens);
    const slipResult = extractSlip(tokens, phoneResult.consumedIndices, groupResult.bloodGroupStarts);
    const consumed = new Set<number>(phoneResult.consumedIndices);
    for (const idx of slipResult.consumedIndices) {
      consumed.add(idx);
    }
    const { units } = extractUnits(tokens, consumed, groupResult.bloodGroupStarts);
    if (units !== undefined) {
      return { units };
    }

    const nums: number[] = [];
    for (const token of tokens) {
      const num = tokenToNumber(token);
      if (num !== null) nums.push(num);
    }
    if (nums.length === 1 && nums[0] >= 1 && nums[0] <= 6) {
      return { units: nums[0] };
    }
    return {};
  }

  if (field === "slipId") {
    let joined = "";
    for (const token of tokens) {
      const digitStr = tokenToDigitString(token);
      if (digitStr !== null) {
        joined += digitStr;
      }
    }
    if (joined.length >= 4 && joined.length <= 6) {
      return { slipId: joined };
    }
    return {};
  }

  return parseComponentLenient(tokens);
}
