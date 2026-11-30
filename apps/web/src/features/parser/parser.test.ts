// OWNER: Adarsh. Agents must NOT edit this file. Make the implementation pass it.
import { describe, expect, it } from "vitest";
import type { Language } from "@app/shared";
import type { ParseResult, RequestFields, RequiredField } from "../types";
import { detectLanguage, parseFieldChoice, parsePhone, parseRequest, parseYesNo } from "./index";

type Case = {
  text: string;
  fields: Partial<RequestFields>;
  missing: RequiredField[];
  ambiguous?: RequiredField[];
  lang?: Language;
  phone?: string;
};

const ALL: RequiredField[] = ["bloodGroup", "units", "component", "slipId"];

const cases: Case[] = [
  // --- Hinglish (Latin script) ---
  { text: "MY Hospital mein 2 unit O negative chahiye, accident case hai", fields: { bloodGroup: "O-", units: 2 }, missing: ["component", "slipId"], lang: "hi" },
  { text: "do bottle O minus chahiye", fields: { bloodGroup: "O-", units: 2 }, missing: ["component", "slipId"], lang: "hi" },
  { text: "teen unit B positive whole blood slip number 4821", fields: { bloodGroup: "B+", units: 3, component: "whole_blood", slipId: "4821" }, missing: [], lang: "hi" },
  { text: "AB plus platelets 1 unit slip 55012", fields: { bloodGroup: "AB+", units: 1, component: "platelets", slipId: "55012" }, missing: [] },
  { text: "safed khoon chahiye A positive 2 unit", fields: { bloodGroup: "A+", units: 2, component: "platelets" }, missing: ["slipId"], lang: "hi" },
  { text: "SDP chahiye O positive", fields: { bloodGroup: "O+", component: "platelets" }, missing: ["units", "slipId"], lang: "hi" },
  { text: "plasma 2 unit B negative parchi number 7731", fields: { bloodGroup: "B-", units: 2, component: "plasma", slipId: "7731" }, missing: [] },
  { text: "Bhaiya CHL hospital me 2 unit A+ chahiye", fields: { bloodGroup: "A+", units: 2 }, missing: ["component", "slipId"], lang: "hi" },
  { text: "RDP chahiye B positive 2 unit", fields: { bloodGroup: "B+", units: 2, component: "platelets" }, missing: ["slipId"] },
  { text: "platlets O positive", fields: { bloodGroup: "O+", component: "platelets" }, missing: ["units", "slipId"] },
  { text: "pura khoon chahiye O positive 2 unit", fields: { bloodGroup: "O+", units: 2, component: "whole_blood" }, missing: ["slipId"] },
  { text: "full blood B positive", fields: { bloodGroup: "B+", component: "whole_blood" }, missing: ["units", "slipId"] },
  { text: "O positive aur slip 98213", fields: { bloodGroup: "O+", slipId: "98213" }, missing: ["units", "component"] },
  { text: "2 unit, slip 4821, O negative", fields: { bloodGroup: "O-", units: 2, slipId: "4821" }, missing: ["component"] },
  { text: "O negative whole blood 2 unit slip 4821 accident case hai jaldi", fields: { bloodGroup: "O-", units: 2, component: "whole_blood", slipId: "4821" }, missing: [] },

  // --- number words for units ---
  { text: "ek unit A negative", fields: { bloodGroup: "A-", units: 1 }, missing: ["component", "slipId"] },
  { text: "char unit O positive", fields: { bloodGroup: "O+", units: 4 }, missing: ["component", "slipId"] },
  { text: "paanch bottle B positive", fields: { bloodGroup: "B+", units: 5 }, missing: ["component", "slipId"] },
  { text: "chhe unit AB positive", fields: { bloodGroup: "AB+", units: 6 }, missing: ["component", "slipId"] },
  { text: "1 bag A negative", fields: { bloodGroup: "A-", units: 1 }, missing: ["component", "slipId"] },
  { text: "2 O negative chahiye", fields: { bloodGroup: "O-", units: 2 }, missing: ["component", "slipId"] },
  { text: "jaldi do O negative 1 unit", fields: { bloodGroup: "O-", units: 1 }, missing: ["component", "slipId"] },

  // --- short / symbol forms ---
  { text: "O-ve 2 units", fields: { bloodGroup: "O-", units: 2 }, missing: ["component", "slipId"] },
  { text: "B+ 3 unit", fields: { bloodGroup: "B+", units: 3 }, missing: ["component", "slipId"] },
  { text: "o +ve do unit", fields: { bloodGroup: "O+", units: 2 }, missing: ["component", "slipId"] },
  { text: "AB-ve platelets", fields: { bloodGroup: "AB-", component: "platelets" }, missing: ["units", "slipId"] },
  { text: "O pos 2 unit", fields: { bloodGroup: "O+", units: 2 }, missing: ["component", "slipId"] },
  { text: "B neg platelets", fields: { bloodGroup: "B-", component: "platelets" }, missing: ["units", "slipId"] },
  { text: "AB negative", fields: { bloodGroup: "AB-" }, missing: ["units", "component", "slipId"] },
  { text: "A negative 2 units", fields: { bloodGroup: "A-", units: 2 }, missing: ["component", "slipId"] },

  // --- corrections: last mention wins ---
  { text: "O positive nahi nahi O negative 2 unit", fields: { bloodGroup: "O-", units: 2 }, missing: ["component", "slipId"] },
  { text: "B positive, sorry, B negative chahiye", fields: { bloodGroup: "B-" }, missing: ["units", "component", "slipId"] },

  // --- ambiguous / missing ---
  { text: "blood group B chahiye 2 unit", fields: { units: 2 }, missing: ["component", "slipId"], ambiguous: ["bloodGroup"] },
  { text: "O group ka blood chahiye", fields: {}, missing: ["units", "component", "slipId"], ambiguous: ["bloodGroup"] },
  { text: "jaldi kijiye please", fields: {}, missing: ALL },
  { text: "10 unit O positive", fields: { bloodGroup: "O+" }, missing: ["component", "slipId"], ambiguous: ["units"] },
  { text: "slip 1234567", fields: {}, missing: ["bloodGroup", "units", "component"], ambiguous: ["slipId"] },

  // --- slip numbers ---
  { text: "slip number 4 8 2 1", fields: { slipId: "4821" }, missing: ["bloodGroup", "units", "component"] },
  { text: "slip number chaar aath do ek", fields: { slipId: "4821" }, missing: ["bloodGroup", "units", "component"] },

  // --- phone numbers are not slips ---
  { text: "mera number 9876543210 hai O positive", fields: { bloodGroup: "O+" }, missing: ["units", "component", "slipId"], phone: "+919876543210" },
  { text: "number 98765 43210, B negative 1 unit", fields: { bloodGroup: "B-", units: 1 }, missing: ["component", "slipId"], phone: "+919876543210" },

  // --- Hindi (Devanagari) ---
  { text: "ओ नेगेटिव दो यूनिट चाहिए", fields: { bloodGroup: "O-", units: 2 }, missing: ["component", "slipId"], lang: "hi" },
  { text: "बी पॉजिटिव तीन बोतल प्लेटलेट्स", fields: { bloodGroup: "B+", units: 3, component: "platelets" }, missing: ["slipId"], lang: "hi" },
  { text: "एबी नेगेटिव एक यूनिट स्लिप नंबर ४८२१", fields: { bloodGroup: "AB-", units: 1, slipId: "4821" }, missing: ["component"], lang: "hi" },
  { text: "२ यूनिट ओ पॉज़िटिव", fields: { bloodGroup: "O+", units: 2 }, missing: ["component", "slipId"], lang: "hi" },
  { text: "ए बी पॉजिटिव एक यूनिट", fields: { bloodGroup: "AB+", units: 1 }, missing: ["component", "slipId"], lang: "hi" },
  { text: "ओ प्लस दो यूनिट", fields: { bloodGroup: "O+", units: 2 }, missing: ["component", "slipId"], lang: "hi" },
  { text: "बी माइनस प्लाज्मा", fields: { bloodGroup: "B-", component: "plasma" }, missing: ["units", "slipId"], lang: "hi" },

  // --- Marathi ---
  { text: "ओ निगेटिव दोन युनिट रक्त हवे आहे", fields: { bloodGroup: "O-", units: 2 }, missing: ["component", "slipId"], lang: "mr" },
  { text: "बी पॉझिटिव तीन बाटल्या पाहिजेत", fields: { bloodGroup: "B+", units: 3 }, missing: ["component", "slipId"], lang: "mr" },

  // --- Gujarati ---
  { text: "ઓ નેગેટિવ બે યુનિટ જોઈએ", fields: { bloodGroup: "O-", units: 2 }, missing: ["component", "slipId"], lang: "gu" },
  { text: "બી પોઝિટિવ ત્રણ બોટલ પ્લેટલેટ્સ", fields: { bloodGroup: "B+", units: 3, component: "platelets" }, missing: ["slipId"], lang: "gu" },
  { text: "૨ યુનિટ ઓ પોઝિટિવ", fields: { bloodGroup: "O+", units: 2 }, missing: ["component", "slipId"], lang: "gu" },

  // --- Indian English ---
  { text: "I need two units of O negative whole blood, slip 4821", fields: { bloodGroup: "O-", units: 2, component: "whole_blood", slipId: "4821" }, missing: [], lang: "en" },
  { text: "Need A positive platelets, one unit", fields: { bloodGroup: "A+", units: 1, component: "platelets" }, missing: ["slipId"], lang: "en" },
  { text: "I need a bag of B positive", fields: { bloodGroup: "B+" }, missing: ["units", "component", "slipId"], lang: "en" },
];

describe("parseRequest", () => {
  it.each(cases)("$text", (c) => {
    const r: ParseResult = parseRequest(c.text);
    expect(r.fields).toEqual(c.fields);
    expect(r.missing).toEqual(c.missing);
    expect(r.ambiguous).toEqual(c.ambiguous ?? []);
    if (c.lang) expect(r.language).toBe(c.lang);
    expect(r.phone).toBe(c.phone);
  });

  it("never throws on empty or junk input", () => {
    for (const t of ["", "   ", "???", "123", "🙏🙏"]) expect(() => parseRequest(t)).not.toThrow();
    expect(parseRequest("").missing).toEqual(ALL);
  });
});

describe("parseYesNo", () => {
  const yes = ["haan", "haan ji sahi hai", "ha", "han", "yes", "yeah", "theek hai", "ok", "confirm", "हाँ", "हां जी", "होय", "हो", "હા"];
  const no = ["nahi", "nahin galat hai", "na", "no", "galat", "नहीं", "नही", "नाही", "ના"];
  it.each(yes)("yes: %s", (t) => expect(parseYesNo(t)).toBe("yes"));
  it.each(no)("no: %s", (t) => expect(parseYesNo(t)).toBe("no"));
  it.each(["kya?", "haan nahi", "", "O negative"])("unclear: %s", (t) => expect(parseYesNo(t)).toBeNull());
});

describe("parseFieldChoice", () => {
  it.each([
    ["blood group badalna hai", "bloodGroup"],
    ["group galat hai", "bloodGroup"],
    ["unit galat hai", "units"],
    ["bottle badlo", "units"],
    ["slip number", "slipId"],
    ["parchi", "slipId"],
    ["platelets chahiye", "component"],
    ["component", "component"],
    ["ब्लड ग्रुप", "bloodGroup"],
    ["यूनिट", "units"],
  ] as const)("%s → %s", (t, f) => expect(parseFieldChoice(t)).toBe(f));
  it("returns null when unclear", () => expect(parseFieldChoice("kuch nahi")).toBeNull());
});

describe("parsePhone", () => {
  it.each([
    ["9876543210", "+919876543210"],
    ["+91 98765 43210", "+919876543210"],
    ["mera number 98765 43210 hai", "+919876543210"],
    ["९८७६५४३२१०", "+919876543210"],
    ["nau aath saat chhe paanch chaar teen do ek shunya", "+919876543210"],
  ])("%s", (t, p) => expect(parsePhone(t)).toBe(p));
  it.each(["1234", "5876543210", "98765", ""])("invalid: %s", (t) => expect(parsePhone(t)).toBeNull());
});

describe("detectLanguage", () => {
  it.each([
    ["I need blood urgently", "en"],
    ["blood chahiye jaldi", "hi"],
    ["खून चाहिए", "hi"],
    ["रक्त पाहिजे", "mr"],
    ["લોહી જોઈએ", "gu"],
  ] as const)("%s → %s", (t, l) => expect(detectLanguage(t)).toBe(l));
});

describe("whole blood is implied by a bare blood / bottle word", () => {
  it("O negative blood 2 bottle chahiye slip 4821", () => {
    expect(parseRequest("O negative blood 2 bottle chahiye slip 4821").fields).toEqual({
      bloodGroup: "O-", units: 2, component: "whole_blood", slipId: "4821",
    });
  });
  it("ओ पॉजिटिव खून दो बोतल 4821", () => {
    expect(parseRequest("ओ पॉजिटिव खून दो बोतल 4821").fields).toEqual({
      bloodGroup: "O+", units: 2, component: "whole_blood", slipId: "4821",
    });
  });
  it("platelets still win over the word blood", () => {
    expect(parseRequest("O negative blood platelets 2 unit 4821").fields.component).toBe("platelets");
  });
});
