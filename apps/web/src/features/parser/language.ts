import type { Language } from "@app/shared";
import { normalize, tokenize } from "./normalize";

const GUJARATI_SCRIPT_RE = /[\u0A80-\u0AFF]/;
const DEVANAGARI_SCRIPT_RE = /[\u0900-\u097F]/;

// Normalized Marathi markers (nukta already stripped by normalize)
const MARATHI_MARKERS: ReadonlySet<string> = new Set([
  "आहे",
  "हवे",
  "हवं",
  "पाहिजे",
  "पाहिजेत",
  "दोन",
  "सहा",
  "बाटल्या",
  "पॉझिटिव",
  "नाही",
  "होय",
]);

const HINGLISH_MARKERS: ReadonlySet<string> = new Set([
  "chahiye",
  "hai",
  "mein",
  "me",
  "ka",
  "ki",
  "ke",
  "bhaiya",
  "khoon",
  "jaldi",
  "nahi",
  "nahin",
  "haan",
  "aur",
  "teen",
  "kijiye",
  "parchi",
  "mera",
  "safed",
  "pura",
  "galat",
  "badlo",
  "badalna",
  "sahi",
  "theek",
  "thik",
  "kuch",
]);

const HINGLISH_BOTTLE_COUNTS: ReadonlySet<string> = new Set(["do", "ek", "teen"]);

/** Detect transcript language ("gu" | "mr" | "hi" | "en") from script and lexical markers. */
export function detectLanguage(text: string): Language {
  if (GUJARATI_SCRIPT_RE.test(text)) {
    return "gu";
  }

  const tokens = tokenize(normalize(text));

  if (DEVANAGARI_SCRIPT_RE.test(text)) {
    for (const token of tokens) {
      if (MARATHI_MARKERS.has(token)) {
        return "mr";
      }
    }
    return "hi";
  }

  let hasBottleWord = false;
  let hasHinglishCount = false;

  for (const token of tokens) {
    if (HINGLISH_MARKERS.has(token)) {
      return "hi";
    }
    if (token === "bottle" || token === "bottles") {
      hasBottleWord = true;
    } else if (HINGLISH_BOTTLE_COUNTS.has(token)) {
      hasHinglishCount = true;
    }
  }

  if (hasBottleWord && hasHinglishCount) {
    return "hi";
  }

  return "en";
}
