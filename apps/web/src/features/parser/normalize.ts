const DEVANAGARI_ZERO = 0x0966;
const GUJARATI_ZERO = 0x0ae6;

/**
 * Normalize Indian speech transcripts (Latin, Devanagari, Gujarati) for token-based parsing.
 * - Converts Devanagari (०-९) and Gujarati (૦-૯) digits to ASCII 0-9.
 * - Strips Devanagari nukta (U+093C) so precomposed and decomposed forms match.
 * - Normalizes Unicode minus to ASCII '-' and lowercases text.
 * - Replaces punctuation with spaces while keeping '+' and '-' attached to tokens.
 */
export function normalize(text: string): string {
  if (!text) return "";

  const mappedDigits = text
    .replace(/[\u0966-\u096F]/g, (ch) => String(ch.charCodeAt(0) - DEVANAGARI_ZERO))
    .replace(/[\u0AE6-\u0AEF]/g, (ch) => String(ch.charCodeAt(0) - GUJARATI_ZERO));

  return mappedDigits
    .normalize("NFD")
    .replace(/\u093C/g, "")
    .normalize("NFC")
    .replace(/\u2212/g, "-")
    .toLowerCase()
    .replace(/[,.\?!;:()[\]{}"'।\u0964]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Split an already-normalized string into non-empty whitespace-delimited tokens. */
export function tokenize(normalized: string): string[] {
  return normalized ? normalized.split(" ") : [];
}
