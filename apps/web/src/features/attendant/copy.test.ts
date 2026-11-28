// OWNER: Adarsh. Agents must NOT edit this file. Make the implementation pass it.
import { describe, expect, it } from "vitest";
import { LANGUAGES, type Language } from "@app/shared";
import type { PromptKey } from "../types";
import { getCopy, spellDigits, speakBloodGroup, speakComponent } from "./copy";

const KEYS: PromptKey[] = [
  "welcome", "askHospital", "hospitalNotFound", "noise", "notUnderstood", "micDenied",
  "ask_bloodGroup", "ask_units", "ask_component", "ask_slipId",
  "confirm", "sayYesNo", "whatToChange", "alerting", "dispatchFailed",
  "askPhone", "confirmPhone", "phoneSaved", "phoneSkipped", "donorAccepted", "closed",
];

const PARAMS = {
  hospital: "MY Hospital", bloodGroup: "O-", units: 2, component: "whole_blood", slipId: "4821",
  alerted: 3, phone: "+919876543210", name: "Rahul Verma", eta: 10, confirmed: 1,
};

const SCRIPT: Record<Exclude<Language, "en">, RegExp> = {
  hi: /[ऀ-ॿ]/, // Devanagari
  mr: /[ऀ-ॿ]/,
  gu: /[઀-૿]/, // Gujarati
};

describe("getCopy completeness", () => {
  for (const lang of LANGUAGES) {
    it.each(KEYS)(`${lang}: %s is non-empty with no leftover placeholders`, (key) => {
      const s = getCopy(key, lang, PARAMS);
      expect(s.trim().length).toBeGreaterThan(5);
      expect(s).not.toMatch(/[{}]|undefined|NaN|null/);
      if (lang !== "en") expect(s).toMatch(SCRIPT[lang]); // spoken in the native script, not romanized
    });
  }
});

describe("Hindi anchors (exact wording — style guide for all other copy)", () => {
  it("welcome", () => {
    expect(getCopy("welcome", "hi", { hospital: "MY Hospital" })).toBe("MY Hospital. माइक दबाइए और ब्लड ग्रुप और यूनिट बताइए।");
  });
  it("noise", () => {
    expect(getCopy("noise", "hi", {})).toBe("यहाँ शोर ज़्यादा है। फ़ोन को मुँह के पास लाकर सिर्फ़ ब्लड ग्रुप और यूनिट बोलिए।");
  });
  it("confirm reads back every field, Rh sign twice, slip digit by digit", () => {
    expect(getCopy("confirm", "hi", PARAMS)).toBe(
      "कन्फ़र्म कीजिए: MY Hospital के लिए 2 यूनिट ओ-नेगेटिव (ओ-माइनस), होल ब्लड, स्लिप नंबर 4 8 2 1। सही है तो 'हाँ' बोलिए, बदलना है तो 'नहीं'।",
    );
  });
  it("whatToChange", () => {
    expect(getCopy("whatToChange", "hi", {})).toBe("क्या बदलना है — ब्लड ग्रुप, यूनिट, कंपोनेंट या स्लिप नंबर?");
  });
  it("donorAccepted", () => {
    expect(getCopy("donorAccepted", "hi", PARAMS)).toBe("एक डोनर कन्फ़र्म हो गए हैं — Rahul Verma, 10 मिनट में पहुँच रहे हैं।");
  });
  it("closed", () => {
    expect(getCopy("closed", "hi", {})).toBe("सभी डोनर कन्फ़र्म हो गए हैं। अलर्ट बंद कर दिया गया है।");
  });
});

describe("notUnderstood re-asks the current question", () => {
  it("with a field", () => {
    expect(getCopy("notUnderstood", "hi", { field: "component" })).toBe(`माफ़ कीजिए, समझ नहीं आया। ${getCopy("ask_component", "hi", {})}`);
  });
  it("without a field", () => {
    expect(getCopy("notUnderstood", "en", { field: "" })).toBe("Sorry, I didn't catch that. Please say the blood group and units again.");
  });
});

describe("English anchors", () => {
  it("confirm", () => {
    expect(getCopy("confirm", "en", PARAMS)).toBe(
      "Please confirm: 2 units of O negative (O minus), whole blood, for MY Hospital, slip number 4 8 2 1. Say 'yes' if correct, or 'no' to change.",
    );
  });
});

describe("helpers", () => {
  it("spellDigits spaces digits so TTS reads them one by one", () => {
    expect(spellDigits("4821")).toBe("4 8 2 1");
    expect(spellDigits("+919876543210")).toBe("9 8 7 6 5 4 3 2 1 0"); // drops +91
  });
  it.each([
    ["O-", "hi", "ओ-नेगेटिव (ओ-माइनस)"],
    ["AB+", "hi", "एबी-पॉज़िटिव (एबी-प्लस)"],
    ["B-", "en", "B negative (B minus)"],
    ["A+", "en", "A positive (A plus)"],
  ] as const)("speakBloodGroup(%s, %s)", (bg, lang, out) => expect(speakBloodGroup(bg, lang)).toBe(out));
  it.each([
    ["whole_blood", "hi", "होल ब्लड"],
    ["platelets", "hi", "प्लेटलेट्स"],
    ["plasma", "en", "plasma"],
  ] as const)("speakComponent(%s, %s)", (c, lang, out) => expect(speakComponent(c, lang)).toBe(out));
  it("every blood group and component has text in every language", () => {
    for (const lang of LANGUAGES) {
      for (const bg of ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const) expect(speakBloodGroup(bg, lang).length).toBeGreaterThan(2);
      for (const c of ["whole_blood", "platelets", "plasma"] as const) expect(speakComponent(c, lang).length).toBeGreaterThan(2);
    }
  });
});
