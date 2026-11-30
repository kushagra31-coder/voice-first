import type { BloodGroup } from "@app/shared";
import { matchPhoneticKey, phoneticKey } from "./phonetic";

type BloodLetter = "O" | "A" | "B" | "AB";
type RhSign = "+" | "-";

const POSITIVE_KEY = phoneticKey("positive");
const NEGATIVE_KEY = phoneticKey("negative");

const RH_FUZZY_TARGETS: ReadonlyArray<{ key: string; value: RhSign }> = [
  { key: POSITIVE_KEY, value: "+" },
  { key: NEGATIVE_KEY, value: "-" },
];

const LETTER_MAP: ReadonlyMap<string, BloodLetter> = new Map<string, BloodLetter>([
  ["o", "O"],
  ["oh", "O"],
  ["ओ", "O"],
  ["ઓ", "O"],
  ["a", "A"],
  ["ए", "A"],
  ["એ", "A"],
  ["b", "B"],
  ["बी", "B"],
  ["બી", "B"],
  ["ab", "AB"],
  ["एबी", "AB"],
  ["એબી", "AB"],
]);

const RH_POSITIVE: ReadonlySet<string> = new Set([
  "positive",
  "pos",
  "plus",
  "+",
  "+ve",
  "पॉजिटिव",
  "पोजिटिव",
  "पॉझिटिव",
  "प्लस",
  "પોઝિટિવ",
  "પ્લસ",
]);

const RH_NEGATIVE: ReadonlySet<string> = new Set([
  "negative",
  "neg",
  "minus",
  "-",
  "-ve",
  "नेगेटिव",
  "निगेटिव",
  "माइनस",
  "નેગેટિવ",
  "માઇનસ",
  "માઈનસ",
]);

const GROUP_KEYWORDS: ReadonlySet<string> = new Set(["group", "ग्रुप", "ગ્રુપ"]);

const ATTACHED_GROUP_RE = /^(ab|a|b|o|एबी|ए|बी|ओ|એબી|એ|બી|ઓ)([+-])(?:ve)?$/;

function parseRh(token: string | undefined): RhSign | null {
  if (!token) return null;
  if (RH_POSITIVE.has(token)) return "+";
  if (RH_NEGATIVE.has(token)) return "-";
  return null;
}

function matchRhAt(tokens: string[], startIndex: number): { sign: RhSign; consumed: number } | null {
  if (startIndex >= tokens.length) return null;

  const token = tokens[startIndex];
  const exact = parseRh(token);
  if (exact) {
    const consumed = (token === "+" || token === "-") && tokens[startIndex + 1] === "ve" ? 2 : 1;
    return { sign: exact, consumed };
  }

  const fuzzySingle = matchPhoneticKey(phoneticKey(token), RH_FUZZY_TARGETS, 1, 4);
  if (fuzzySingle !== undefined) {
    return { sign: fuzzySingle, consumed: 1 };
  }

  if (startIndex + 1 < tokens.length) {
    const fuzzyPair = matchPhoneticKey(
      phoneticKey(token + tokens[startIndex + 1]),
      RH_FUZZY_TARGETS,
      1,
      4,
    );
    if (fuzzyPair !== undefined) {
      return { sign: fuzzyPair, consumed: 2 };
    }
  }

  return null;
}

function isTwoTokenAB(t0: string, t1: string | undefined): boolean {
  return (
    (t0 === "a" && t1 === "b") ||
    (t0 === "ए" && t1 === "बी") ||
    (t0 === "એ" && t1 === "બી")
  );
}

type GroupMatch =
  | { kind: "concrete"; value: BloodGroup }
  | { kind: "ambiguous" };

/**
 * Extract the last mentioned blood group from normalized tokens.
 * Tracks start indices of all blood group mentions for bare-unit detection.
 */
export function extractBloodGroup(tokens: string[]): {
  bloodGroup?: BloodGroup;
  ambiguous: boolean;
  bloodGroupStarts: Set<number>;
  consumedIndices: Set<number>;
} {
  const bloodGroupStarts = new Set<number>();
  const consumedIndices = new Set<number>();
  let lastMatch: GroupMatch | null = null;

  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i];

    // 1. Attached form: b+, o-ve, ab-ve, o-, etc.
    const attached = ATTACHED_GROUP_RE.exec(token);
    if (attached) {
      const letter = LETTER_MAP.get(attached[1]);
      const sign = attached[2] as RhSign;
      if (letter) {
        bloodGroupStarts.add(i);
        consumedIndices.add(i);
        lastMatch = { kind: "concrete", value: `${letter}${sign}` as BloodGroup };
        if ((token.endsWith("+") || token.endsWith("-")) && tokens[i + 1] === "ve") {
          consumedIndices.add(i + 1);
          i += 2;
        } else {
          i += 1;
        }
        continue;
      }
    }

    // 2. Two-token AB: "a b", "ए बी", "એ બી"
    if (isTwoTokenAB(token, tokens[i + 1])) {
      const rhMatch = matchRhAt(tokens, i + 2);
      if (rhMatch) {
        bloodGroupStarts.add(i);
        for (let k = i; k < i + 2 + rhMatch.consumed; k++) {
          consumedIndices.add(k);
        }
        lastMatch = { kind: "concrete", value: `AB${rhMatch.sign}` as BloodGroup };
        i += 2 + rhMatch.consumed;
        continue;
      }
      if (GROUP_KEYWORDS.has(tokens[i - 1] ?? "") || GROUP_KEYWORDS.has(tokens[i + 2] ?? "")) {
        bloodGroupStarts.add(i);
        consumedIndices.add(i);
        consumedIndices.add(i + 1);
        lastMatch = { kind: "ambiguous" };
        i += 2;
        continue;
      }
    }

    // 3. Single-token letter followed by Rh or adjacent to group keyword
    // Also treat "0" as "O" only when immediately followed by an explicit Rh sign ("0 negative").
    const letter = LETTER_MAP.get(token);
    const letterOrZero = letter ?? (token === "0" ? "O" : undefined);
    if (letterOrZero) {
      const rhMatch = matchRhAt(tokens, i + 1);
      if (rhMatch) {
        bloodGroupStarts.add(i);
        for (let k = i; k < i + 1 + rhMatch.consumed; k++) {
          consumedIndices.add(k);
        }
        lastMatch = { kind: "concrete", value: `${letterOrZero}${rhMatch.sign}` as BloodGroup };
        i += 1 + rhMatch.consumed;
        continue;
      }
      if (letter && (GROUP_KEYWORDS.has(tokens[i - 1] ?? "") || GROUP_KEYWORDS.has(tokens[i + 1] ?? ""))) {
        bloodGroupStarts.add(i);
        consumedIndices.add(i);
        lastMatch = { kind: "ambiguous" };
        i += 1;
        continue;
      }
    }

    i += 1;
  }

  if (!lastMatch) {
    return { ambiguous: false, bloodGroupStarts, consumedIndices };
  }

  if (lastMatch.kind === "ambiguous") {
    return { ambiguous: true, bloodGroupStarts, consumedIndices };
  }

  return { bloodGroup: lastMatch.value, ambiguous: false, bloodGroupStarts, consumedIndices };
}
