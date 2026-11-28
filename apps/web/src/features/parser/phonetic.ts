const INDIC_CONSONANTS: ReadonlyMap<string, string> = new Map<string, string>([
  // Devanagari
  ["क", "k"],
  ["ख", "k"],
  ["ग", "g"],
  ["घ", "g"],
  ["च", "c"],
  ["छ", "c"],
  ["ज", "s"],
  ["झ", "s"],
  ["श", "s"],
  ["ष", "s"],
  ["स", "s"],
  ["ट", "t"],
  ["ठ", "t"],
  ["त", "t"],
  ["थ", "t"],
  ["ड", "d"],
  ["ढ", "d"],
  ["द", "d"],
  ["ध", "d"],
  ["न", "n"],
  ["ण", "n"],
  ["ङ", "n"],
  ["ञ", "n"],
  ["ऩ", "n"],
  ["प", "p"],
  ["फ", "p"],
  ["ब", "b"],
  ["भ", "b"],
  ["म", "m"],
  ["य", "y"],
  ["र", "r"],
  ["ऱ", "r"],
  ["ल", "l"],
  ["ळ", "l"],
  ["ऴ", "l"],
  ["व", "v"],
  ["ह", "h"],
  // Gujarati
  ["ક", "k"],
  ["ખ", "k"],
  ["ગ", "g"],
  ["ઘ", "g"],
  ["ચ", "c"],
  ["છ", "c"],
  ["જ", "s"],
  ["ઝ", "s"],
  ["શ", "s"],
  ["ષ", "s"],
  ["સ", "s"],
  ["ટ", "t"],
  ["ઠ", "t"],
  ["ત", "t"],
  ["થ", "t"],
  ["ડ", "d"],
  ["ઢ", "d"],
  ["દ", "d"],
  ["ધ", "d"],
  ["ન", "n"],
  ["ણ", "n"],
  ["ઙ", "n"],
  ["ઞ", "n"],
  ["પ", "p"],
  ["ફ", "p"],
  ["બ", "b"],
  ["ભ", "b"],
  ["મ", "m"],
  ["ય", "y"],
  ["ર", "r"],
  ["લ", "l"],
  ["ળ", "l"],
  ["વ", "v"],
  ["હ", "h"],
]);

const LATIN_DIGRAPHS: ReadonlyMap<string, string> = new Map<string, string>([
  ["ph", "p"],
  ["th", "t"],
  ["sh", "s"],
  ["ch", "c"],
  ["kh", "k"],
  ["gh", "g"],
  ["dh", "d"],
  ["bh", "b"],
]);

const INDIC_VOWEL_OR_MATRA_RE =
  /[\u0904-\u0914\u093E-\u094C\u094E-\u094F\u0955-\u0957\u0960-\u0963\u0972-\u0977\u0A85-\u0A94\u0ABE-\u0ACC\u0AE0-\u0AE3]/;

const INDIC_SKIP_MARK_RE =
  /[\u0900-\u0903\u093C\u094D\u0A81-\u0A83\u0ABC\u0ACD]/;

const LATIN_VOWELS = new Set(["a", "e", "i", "o", "u"]);

/**
 * Compute a script-independent consonant skeleton key for Latin, Devanagari, and Gujarati words.
 */
export function phoneticKey(word: string): string {
  const input = word.normalize("NFD").toLowerCase();
  const raw: string[] = [];

  let i = 0;
  while (i < input.length) {
    const ch = input[i];

    const indic = INDIC_CONSONANTS.get(ch);
    if (indic !== undefined) {
      raw.push(indic);
      i += 1;
      continue;
    }

    if (INDIC_VOWEL_OR_MATRA_RE.test(ch)) {
      raw.push("_");
      i += 1;
      continue;
    }

    if (INDIC_SKIP_MARK_RE.test(ch)) {
      i += 1;
      continue;
    }

    if (ch >= "a" && ch <= "z") {
      if (i + 1 < input.length) {
        const pair = input.slice(i, i + 2);
        const digraph = LATIN_DIGRAPHS.get(pair);
        if (digraph !== undefined) {
          raw.push(digraph);
          i += 2;
          continue;
        }
      }

      if (LATIN_VOWELS.has(ch)) {
        raw.push("_");
      } else if (ch === "w") {
        raw.push("v");
      } else if (ch === "z" || ch === "j") {
        raw.push("s");
      } else if (ch === "q" || ch === "c") {
        raw.push("k");
      } else if (ch === "x") {
        raw.push("k", "s");
      } else {
        raw.push(ch);
      }

      i += 1;
      continue;
    }

    i += 1;
  }

  // Collapse consecutive identical symbols while keeping "_" vowel boundaries intact.
  const collapsed: string[] = [];
  for (const sym of raw) {
    if (collapsed.length === 0 || collapsed[collapsed.length - 1] !== sym) {
      collapsed.push(sym);
    }
  }

  // Strip vowel markers, then drop non-initial "y" and "h".
  const withoutVowels = collapsed.filter((sym) => sym !== "_");
  const filtered: string[] = [];
  for (let idx = 0; idx < withoutVowels.length; idx++) {
    const sym = withoutVowels[idx];
    if (idx > 0 && (sym === "y" || sym === "h")) {
      continue;
    }
    filtered.push(sym);
  }

  return filtered
    .join("")
    .replace(/tl/g, "l")
    .replace(/([ptkbdg])s$/, "$1");
}

/** Standard two-row DP Levenshtein edit distance. */
export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  let curr = new Array<number>(n + 1).fill(0);

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const ca = a[i - 1];
    for (let j = 1; j <= n; j++) {
      const cost = ca === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[n];
}

/**
 * Find the unique closest target whose phonetic key is within `maxDistance` of `key`,
 * provided `key.length >= minKeyLength`.
 */
export function matchPhoneticKey<T>(
  key: string,
  targets: ReadonlyArray<{ key: string; value: T }>,
  maxDistance: number,
  minKeyLength: number,
): T | undefined {
  if (key.length < minKeyLength) return undefined;

  let bestDistance = maxDistance + 1;
  let bestValue: T | undefined;
  let tie = false;

  for (const target of targets) {
    const dist = levenshtein(key, target.key);
    if (dist > maxDistance) continue;

    if (dist < bestDistance) {
      bestDistance = dist;
      bestValue = target.value;
      tie = false;
    } else if (dist === bestDistance) {
      tie = true;
    }
  }

  return tie ? undefined : bestValue;
}
