import type { Component } from "@app/shared";
import { matchPhoneticKey, phoneticKey } from "./phonetic";

export const PLATELETS_KEY = phoneticKey("platelets");
export const PLASMA_KEY = phoneticKey("plasma");

export const COMPONENT_FUZZY_TARGETS: ReadonlyArray<{ key: string; value: Component }> = [
  { key: PLATELETS_KEY, value: "platelets" },
  { key: PLASMA_KEY, value: "plasma" },
];

const PLATELET_WORDS: ReadonlySet<string> = new Set([
  "platelet",
  "platelets",
  "platlet",
  "platlets",
  "plaatelet",
  "plaatelets",
  "sdp",
  "rdp",
  "प्लेटलेट्स",
  "प्लेटलेट",
  "પ્લેટલેટ્સ",
  "પ્લેટલેટ",
]);

const PLASMA_WORDS: ReadonlySet<string> = new Set([
  "plasma",
  "प्लाज्मा",
  "प्लाजमा",
  "પ્લાઝમા",
  "પ્લાઝ્મા",
]);

const WHOLE_BLOOD_PHRASES: ReadonlySet<string> = new Set([
  "whole blood",
  "full blood",
  "pura khoon",
  "poora khoon",
  "pura blood",
  "poora blood",
  "होल ब्लड",
  "पूरा खून",
  "હોલ બ્લડ",
]);

const GENERIC_BLOOD_WORDS: ReadonlySet<string> = new Set([
  "blood", "khoon", "khun", "bottle", "bottles",
  "ब्लड", "खून", "खुन", "बोतल", "બ્લડ", "ખૂન", "બોટલ",
]);
const GROUP_WORDS: ReadonlySet<string> = new Set(["group", "grup", "gruop", "ग्रुप", "ગ્રુપ"]);

/**
 * "O negative blood, 2 bottle": nobody says "whole". A bare blood/khoon/bottle word with no platelets or plasma
 * word means whole blood. ("blood group" is not a component.) The Confirm screen lets the attendant change it.
 */
export function inferWholeBlood(tokens: string[], consumed?: ReadonlySet<number>): Component | undefined {
  for (let i = 0; i < tokens.length; i++) {
    if (consumed?.has(i)) continue;
    const t = tokens[i];
    if (t !== undefined && GENERIC_BLOOD_WORDS.has(t) && !GROUP_WORDS.has(tokens[i + 1] ?? "")) return "whole_blood";
  }
  return undefined;
}

/** Extract the last mentioned blood component from normalized tokens, or undefined. */
export function extractComponent(
  tokens: string[],
  consumed?: ReadonlySet<number>,
): Component | undefined {
  let result: Component | undefined;

  let i = 0;
  while (i < tokens.length) {
    if (consumed?.has(i)) {
      i += 1;
      continue;
    }

    if (i + 1 < tokens.length && !consumed?.has(i + 1)) {
      const pair = `${tokens[i]} ${tokens[i + 1]}`;
      if (pair === "safed khoon") {
        result = "platelets";
        i += 2;
        continue;
      }
      if (WHOLE_BLOOD_PHRASES.has(pair)) {
        result = "whole_blood";
        i += 2;
        continue;
      }
    }

    const token = tokens[i];
    if (PLATELET_WORDS.has(token)) {
      result = "platelets";
      i += 1;
      continue;
    }
    if (PLASMA_WORDS.has(token)) {
      result = "plasma";
      i += 1;
      continue;
    }

    const fuzzySingle = matchPhoneticKey(phoneticKey(token), COMPONENT_FUZZY_TARGETS, 1, 4);
    if (fuzzySingle !== undefined) {
      result = fuzzySingle;
      i += 1;
      continue;
    }

    if (i + 1 < tokens.length && !consumed?.has(i + 1)) {
      const nextToken = tokens[i + 1];
      if (!PLATELET_WORDS.has(nextToken) && !PLASMA_WORDS.has(nextToken)) {
        const fuzzyPair = matchPhoneticKey(
          phoneticKey(token + nextToken),
          COMPONENT_FUZZY_TARGETS,
          1,
          4,
        );
        if (fuzzyPair !== undefined) {
          result = fuzzyPair;
          i += 2;
          continue;
        }
      }
    }

    i += 1;
  }

  return result;
}
