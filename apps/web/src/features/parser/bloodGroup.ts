import type { BloodGroup } from "@app/shared";

type BloodLetter = "O" | "A" | "B" | "AB";
type RhSign = "+" | "-";

const LETTER_MAP: ReadonlyMap<string, BloodLetter> = new Map<string, BloodLetter>([
  ["o", "O"],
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
} {
  const bloodGroupStarts = new Set<number>();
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
        lastMatch = { kind: "concrete", value: `${letter}${sign}` as BloodGroup };
        if ((token.endsWith("+") || token.endsWith("-")) && tokens[i + 1] === "ve") {
          i += 2;
        } else {
          i += 1;
        }
        continue;
      }
    }

    // 2. Two-token AB: "a b", "ए बी", "એ બી"
    if (isTwoTokenAB(token, tokens[i + 1])) {
      const rhToken = tokens[i + 2];
      const rh = parseRh(rhToken);
      if (rh) {
        bloodGroupStarts.add(i);
        lastMatch = { kind: "concrete", value: `AB${rh}` as BloodGroup };
        if ((rhToken === "+" || rhToken === "-") && tokens[i + 3] === "ve") {
          i += 4;
        } else {
          i += 3;
        }
        continue;
      }
      if (GROUP_KEYWORDS.has(tokens[i - 1] ?? "") || GROUP_KEYWORDS.has(tokens[i + 2] ?? "")) {
        bloodGroupStarts.add(i);
        lastMatch = { kind: "ambiguous" };
        i += 2;
        continue;
      }
    }

    // 3. Single-token letter followed by Rh or adjacent to group keyword
    const letter = LETTER_MAP.get(token);
    if (letter) {
      const rhToken = tokens[i + 1];
      const rh = parseRh(rhToken);
      if (rh) {
        bloodGroupStarts.add(i);
        lastMatch = { kind: "concrete", value: `${letter}${rh}` as BloodGroup };
        if ((rhToken === "+" || rhToken === "-") && tokens[i + 2] === "ve") {
          i += 3;
        } else {
          i += 2;
        }
        continue;
      }
      if (GROUP_KEYWORDS.has(tokens[i - 1] ?? "") || GROUP_KEYWORDS.has(tokens[i + 1] ?? "")) {
        bloodGroupStarts.add(i);
        lastMatch = { kind: "ambiguous" };
        i += 1;
        continue;
      }
    }

    i += 1;
  }

  if (!lastMatch) {
    return { ambiguous: false, bloodGroupStarts };
  }

  if (lastMatch.kind === "ambiguous") {
    return { ambiguous: true, bloodGroupStarts };
  }

  return { bloodGroup: lastMatch.value, ambiguous: false, bloodGroupStarts };
}
