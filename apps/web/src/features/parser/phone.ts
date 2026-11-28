import { normalize, tokenize } from "./normalize";
import { DIGIT_WORDS } from "./numbers";

type PhoneTokenInfo = {
  digits: string;
  hasPlus: boolean;
};

type PhoneCandidate = {
  phone: string;
  endIndex: number;
};

function getPhoneTokenInfo(token: string, isFirst: boolean): PhoneTokenInfo | null {
  if (/^\+?\d[\d-]*$/.test(token)) {
    const hasPlus = token.startsWith("+");
    if (hasPlus && !isFirst) return null;
    const digits = token.replace(/\D/g, "");
    return digits ? { digits, hasPlus } : null;
  }

  const wordDigit = DIGIT_WORDS.get(token);
  if (wordDigit !== undefined) {
    return { digits: String(wordDigit), hasPlus: false };
  }

  return null;
}

/**
 * Extract an Indian 10-digit mobile number (starting 6-9, optional +91/91 prefix)
 * from normalized tokens, returning the formatted "+91XXXXXXXXXX" and consumed token indices.
 */
export function extractPhone(tokens: string[]): { phone?: string; consumedIndices: Set<number> } {
  for (let i = 0; i < tokens.length; i++) {
    const first = getPhoneTokenInfo(tokens[i], true);
    if (!first) continue;

    let digits = "";
    let match10: PhoneCandidate | null = null;
    let match12: PhoneCandidate | null = null;
    let maxRunLength = 0;

    for (let j = i; j < tokens.length; j++) {
      const info = getPhoneTokenInfo(tokens[j], j === i);
      if (!info) break;

      digits += info.digits;
      maxRunLength = digits.length;

      if (digits.length > 12) break;

      if (digits.length === 10 && !first.hasPlus && /^[6-9]\d{9}$/.test(digits)) {
        match10 = { phone: `+91${digits}`, endIndex: j };
      }

      if (digits.length === 12 && /^91[6-9]\d{9}$/.test(digits)) {
        match12 = { phone: `+91${digits.slice(2)}`, endIndex: j };
      }
    }

    let chosen: PhoneCandidate | null = null;
    if (first.hasPlus || first.digits === "91" || first.digits.length === 12) {
      chosen = match12 ?? (!first.hasPlus ? match10 : null);
    } else {
      chosen = match10 ?? (maxRunLength === 12 ? match12 : null);
    }

    if (chosen) {
      const consumedIndices = new Set<number>();
      for (let k = i; k <= chosen.endIndex; k++) {
        consumedIndices.add(k);
      }
      return { phone: chosen.phone, consumedIndices };
    }
  }

  return { consumedIndices: new Set<number>() };
}

/** Parse a 10-digit Indian mobile number ("+91XXXXXXXXXX") from raw speech text, or null. */
export function parsePhone(text: string): string | null {
  const tokens = tokenize(normalize(text));
  return extractPhone(tokens).phone ?? null;
}
