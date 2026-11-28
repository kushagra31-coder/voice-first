import { tokenToNumber } from "./numbers";

export const UNIT_WORDS: ReadonlySet<string> = new Set([
  "unit",
  "units",
  "bottle",
  "bottles",
  "bag",
  "bags",
  "यूनिट",
  "युनिट",
  "यूनिट्स",
  "बोतल",
  "बोतलें",
  "बाटली",
  "बाटल्या",
  "યુનિટ",
  "બોટલ",
  "બોટલો",
]);

type UnitMatch =
  | { kind: "concrete"; value: number }
  | { kind: "ambiguous" };

/**
 * Extract units (1..6).
 * Explicit `<number> <unitWord>` always beats bare `<number> <bloodGroup>`.
 * Numbers outside 1..6 with an explicit unit word yield ambiguous.
 */
export function extractUnits(
  tokens: string[],
  consumed: Set<number>,
  bloodGroupStarts: Set<number>,
): { units?: number; ambiguous: boolean } {
  let lastExplicit: UnitMatch | null = null;

  for (let i = 0; i < tokens.length - 1; i++) {
    if (consumed.has(i)) continue;
    if (!UNIT_WORDS.has(tokens[i + 1])) continue;

    const num = tokenToNumber(tokens[i]);
    if (num === null) continue;

    if (num >= 1 && num <= 6) {
      lastExplicit = { kind: "concrete", value: num };
    } else {
      lastExplicit = { kind: "ambiguous" };
    }
  }

  if (lastExplicit) {
    return lastExplicit.kind === "concrete"
      ? { units: lastExplicit.value, ambiguous: false }
      : { ambiguous: true };
  }

  let lastBare: number | undefined;
  for (let i = 0; i < tokens.length - 1; i++) {
    if (consumed.has(i)) continue;
    if (!bloodGroupStarts.has(i + 1)) continue;

    const num = tokenToNumber(tokens[i]);
    if (num !== null && num >= 1 && num <= 6) {
      lastBare = num;
    }
  }

  if (lastBare !== undefined) {
    return { units: lastBare, ambiguous: false };
  }

  return { ambiguous: false };
}
