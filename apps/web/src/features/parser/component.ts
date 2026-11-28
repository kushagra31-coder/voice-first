import type { Component } from "@app/shared";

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

/** Extract the last mentioned blood component from normalized tokens, or undefined. */
export function extractComponent(tokens: string[]): Component | undefined {
  let result: Component | undefined;

  let i = 0;
  while (i < tokens.length) {
    if (i + 1 < tokens.length) {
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
    } else if (PLASMA_WORDS.has(token)) {
      result = "plasma";
    }

    i += 1;
  }

  return result;
}
