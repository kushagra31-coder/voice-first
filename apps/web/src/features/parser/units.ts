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
): { units?: number; ambiguous: boolean; consumedIndices: Set<number> } {
  let lastExplicit: UnitMatch | null = null;
  const explicitConsumed = new Set<number>();

  for (let i = 0; i < tokens.length - 1; i++) {
    if (consumed.has(i)) continue;
    if (!UNIT_WORDS.has(tokens[i + 1])) continue;

    const num = tokenToNumber(tokens[i]);
    if (num === null) continue;

    explicitConsumed.add(i);
    explicitConsumed.add(i + 1);
    if (num >= 1 && num <= 6) {
      lastExplicit = { kind: "concrete", value: num };
    } else {
      lastExplicit = { kind: "ambiguous" };
    }
  }

  if (lastExplicit) {
    return lastExplicit.kind === "concrete"
      ? { units: lastExplicit.value, ambiguous: false, consumedIndices: explicitConsumed }
      : { ambiguous: true, consumedIndices: explicitConsumed };
  }

  let lastBare: number | undefined;
  const bareConsumed = new Set<number>();
  for (let i = 0; i < tokens.length - 1; i++) {
    if (consumed.has(i)) continue;
    if (!bloodGroupStarts.has(i + 1)) continue;

    const num = tokenToNumber(tokens[i]);
    if (num !== null && num >= 1 && num <= 6) {
      bareConsumed.add(i);
      lastBare = num;
    }
  }

  if (lastBare !== undefined) {
    return { units: lastBare, ambiguous: false, consumedIndices: bareConsumed };
  }

  return { ambiguous: false, consumedIndices: new Set<number>() };
}
