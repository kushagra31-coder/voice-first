import type { YesNo } from "../types";
import { normalize, tokenize } from "./normalize";

const YES_WORDS: ReadonlySet<string> = new Set([
  "haan",
  "haa",
  "ha",
  "han",
  "hanji",
  "ji",
  "yes",
  "yeah",
  "yep",
  "sahi",
  "theek",
  "thik",
  "ok",
  "okay",
  "confirm",
  "हाँ",
  "हां",
  "हा",
  "होय",
  "हो",
  "હા",
]);

const NO_WORDS: ReadonlySet<string> = new Set([
  "nahi",
  "nahin",
  "nai",
  "na",
  "no",
  "nope",
  "galat",
  "badlo",
  "change",
  "नहीं",
  "नही",
  "नाही",
  "ના",
]);

/** Token-based yes/no detection; returns null if both or neither appear. */
export function parseYesNo(text: string): YesNo {
  const tokens = tokenize(normalize(text));
  let hasYes = false;
  let hasNo = false;

  for (const token of tokens) {
    if (YES_WORDS.has(token)) hasYes = true;
    if (NO_WORDS.has(token)) hasNo = true;
  }

  if (hasYes && !hasNo) return "yes";
  if (hasNo && !hasYes) return "no";
  return null;
}
