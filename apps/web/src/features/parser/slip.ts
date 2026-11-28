import { tokenToDigitString } from "./numbers";
import { UNIT_WORDS } from "./units";

const SLIP_KEYWORDS: ReadonlySet<string> = new Set([
  "slip",
  "parchi",
  "receipt",
  "स्लिप",
  "पर्ची",
  "સ્લિપ",
  "પર્ચી",
]);

const SLIP_OPTIONAL_AFTER: ReadonlySet<string> = new Set([
  "number",
  "no",
  "num",
  "नंबर",
  "નંબર",
]);

type SlipMatch =
  | { kind: "concrete"; value: string; indices: number[] }
  | { kind: "ambiguous"; indices: number[] };

/**
 * Extract slip ID (4-6 digits).
 * - After a slip keyword (with optional "number"/"no"/"नंबर"), joins following digits/number words.
 * - 7-9 digits after a slip keyword marks slipId as ambiguous.
 * - Without a keyword, falls back to standalone 4-6 digit unconsumed tokens.
 */
export function extractSlip(
  tokens: string[],
  consumed: Set<number>,
  bloodGroupStarts: Set<number>,
): { slipId?: string; ambiguous: boolean; consumedIndices: Set<number> } {
  const keywordMatches: SlipMatch[] = [];

  for (let i = 0; i < tokens.length; i++) {
    if (consumed.has(i) || !SLIP_KEYWORDS.has(tokens[i])) continue;

    let j = i + 1;
    if (j < tokens.length && !consumed.has(j) && SLIP_OPTIONAL_AFTER.has(tokens[j])) {
      j += 1;
    }

    let joined = "";
    const indices: number[] = [];

    while (j < tokens.length && !consumed.has(j)) {
      const digitStr = tokenToDigitString(tokens[j]);
      if (digitStr === null) break;

      if (j + 1 < tokens.length && UNIT_WORDS.has(tokens[j + 1])) {
        break;
      }

      if (joined.length >= 4 && joined.length <= 6 && bloodGroupStarts.has(j + 1)) {
        break;
      }

      joined += digitStr;
      indices.push(j);
      j += 1;
    }

    if (joined.length >= 4 && joined.length <= 6) {
      keywordMatches.push({ kind: "concrete", value: joined, indices });
    } else if (joined.length >= 7 && joined.length <= 9) {
      keywordMatches.push({ kind: "ambiguous", indices });
    }
  }

  if (keywordMatches.length > 0) {
    const consumedIndices = new Set<number>();
    for (const match of keywordMatches) {
      for (const idx of match.indices) {
        consumedIndices.add(idx);
      }
    }
    const last = keywordMatches[keywordMatches.length - 1];
    if (last.kind === "concrete") {
      return { slipId: last.value, ambiguous: false, consumedIndices };
    }
    return { ambiguous: true, consumedIndices };
  }

  let standaloneValue: string | undefined;
  let standaloneIndex = -1;

  for (let i = 0; i < tokens.length; i++) {
    if (consumed.has(i)) continue;
    if (/^\d{4,6}$/.test(tokens[i])) {
      standaloneValue = tokens[i];
      standaloneIndex = i;
    }
  }

  if (standaloneValue !== undefined) {
    return {
      slipId: standaloneValue,
      ambiguous: false,
      consumedIndices: new Set<number>([standaloneIndex]),
    };
  }

  return { ambiguous: false, consumedIndices: new Set<number>() };
}
