/** Spoken single-digit words (0-9) across Hinglish, English, Hindi, Marathi, and Gujarati. */
export const DIGIT_WORDS: ReadonlyMap<string, number> = new Map<string, number>([
  // Hinglish
  ["shunya", 0],
  ["zero", 0],
  ["ek", 1],
  ["ik", 1],
  ["do", 2],
  ["teen", 3],
  ["tin", 3],
  ["char", 4],
  ["chaar", 4],
  ["paanch", 5],
  ["panch", 5],
  ["chhe", 6],
  ["chhah", 6],
  ["che", 6],
  ["saat", 7],
  ["sat", 7],
  ["aath", 8],
  ["ath", 8],
  ["nau", 9],
  ["nav", 9],
  // English ("a" is intentionally excluded)
  ["one", 1],
  ["two", 2],
  ["three", 3],
  ["four", 4],
  ["five", 5],
  ["six", 6],
  ["seven", 7],
  ["eight", 8],
  ["nine", 9],
  // Hindi (Devanagari)
  ["शून्य", 0],
  ["एक", 1],
  ["दो", 2],
  ["तीन", 3],
  ["चार", 4],
  ["पांच", 5],
  ["पाँच", 5],
  ["छह", 6],
  ["छः", 6],
  ["सात", 7],
  ["आठ", 8],
  ["नौ", 9],
  // Marathi (Devanagari additions)
  ["दोन", 2],
  ["पाच", 5],
  ["सहा", 6],
  ["नऊ", 9],
  // Gujarati words transcribed in Devanagari
  ["बे", 2],
  ["त्रण", 3],
  ["छ", 6],
  ["नव", 9],
  // Gujarati
  ["શૂન્ય", 0],
  ["એક", 1],
  ["બે", 2],
  ["ત્રણ", 3],
  ["ચાર", 4],
  ["પાંચ", 5],
  ["છ", 6],
  ["સાત", 7],
  ["આઠ", 8],
  ["નવ", 9],
]);

const EXTRA_NUMBER_WORDS: ReadonlyMap<string, number> = new Map<string, number>([
  ["ten", 10],
  ["das", 10],
  ["दस", 10],
  ["દસ", 10],
]);

/** Convert a digit token or single-digit word (0-9) to its ASCII digit string, or null. */
export function tokenToDigitString(token: string): string | null {
  if (/^\d+$/.test(token)) return token;
  const wordVal = DIGIT_WORDS.get(token);
  return wordVal !== undefined ? String(wordVal) : null;
}

/** Convert a numeric token or number word to a number, or null. */
export function tokenToNumber(token: string): number | null {
  if (/^\d+$/.test(token)) return Number(token);
  const digitVal = DIGIT_WORDS.get(token);
  if (digitVal !== undefined) return digitVal;
  const extraVal = EXTRA_NUMBER_WORDS.get(token);
  return extraVal !== undefined ? extraVal : null;
}
