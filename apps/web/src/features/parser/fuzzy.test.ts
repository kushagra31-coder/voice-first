// OWNER: Adarsh. Agents must NOT edit this file. Make the implementation pass it (and keep parser.test.ts passing).
import { describe, expect, it } from "vitest";
import { parseForField, parseRequest, phoneticKey } from "./index";

describe("phoneticKey — same sound, same key across scripts", () => {
  it.each([
    ["platelets", "प्लेटलेट्स"],
    ["platelets", "playlets"],
    ["platelets", "प्लैटलेट्स"],
    ["plasma", "प्लाज्मा"],
    ["plasma", "પ્લાઝમા"],
    ["negative", "नेगेटिव"],
    ["negative", "निगेटिव"],
    ["positive", "पॉजिटिव"],
    ["positive", "પોઝિટિવ"],
  ])("%s ≈ %s", (a, b) => expect(phoneticKey(a)).toBe(phoneticKey(b)));

  it("different words get different keys", () => {
    expect(phoneticKey("plasma")).not.toBe(phoneticKey("platelets"));
    expect(phoneticKey("positive")).not.toBe(phoneticKey("negative"));
  });
});

describe("parseRequest tolerates common speech-to-text misspellings", () => {
  it.each([
    ["प्लेटलेट्स् चाहिए", "platelets"],
    ["प्लेटलैट्स चाहिए", "platelets"],
    ["प्लैटलेट्स चाहिए", "platelets"],
    ["पलेटलेट्स चाहिए", "platelets"],
    ["प्लेट लेट्स चाहिए", "platelets"],
    ["playlets chahiye", "platelets"],
    ["plate lets chahiye", "platelets"],
    ["platelet's chahiye", "platelets"],
    ["plasmaa chahiye", "plasma"],
    ["प्लाज़मा चाहिए", "plasma"],
  ] as const)("%s → %s", (text, component) => expect(parseRequest(text).fields.component).toBe(component));

  it.each([
    ["O nagetive 2 unit", "O-"],
    ["o negetive 2 unit", "O-"],
    ["बी पोसिटिव 2 यूनिट", "B+"],
    ["AB positiv", "AB+"],
    ["ओ निगेटिव्ह", "O-"],
  ] as const)("%s → %s", (text, bg) => expect(parseRequest(text).fields.bloodGroup).toBe(bg));

  it("does not invent components from unrelated words", () => {
    for (const t of ["plates lao", "please jaldi", "plastic bag", "player", "hello hello"]) {
      expect(parseRequest(t).fields.component).toBeUndefined();
    }
  });
});

describe("parseForField — lenient when we just asked for one field", () => {
  it.each([
    ["plate", { component: "platelets" }],
    ["प्लेट", { component: "platelets" }],
    ["प्लेटस", { component: "platelets" }],
    ["safed", { component: "platelets" }],
    ["plasm", { component: "plasma" }],
    ["प्लाज", { component: "plasma" }],
    ["whole", { component: "whole_blood" }],
    ["पूरा", { component: "whole_blood" }],
    ["होल", { component: "whole_blood" }],
    ["hello", {}],
    ["hello hello", {}],
    ["haan ji bolo", {}],
    ["acha theek hai", {}],
    ["please", {}],
    ["please jaldi", {}],
    ["plates", {}],
  ] as const)("component: %s", (t, out) => expect(parseForField(t, "component")).toEqual(out));

  it.each([
    ["do", { units: 2 }],
    ["teen", { units: 3 }],
    ["3", { units: 3 }],
    ["दो", { units: 2 }],
    ["बे", { units: 2 }],
    ["8", {}],
    ["haan", {}],
  ] as const)("units: %s", (t, out) => expect(parseForField(t, "units")).toEqual(out));

  it.each([
    ["4821", { slipId: "4821" }],
    ["chaar aath do ek", { slipId: "4821" }],
    ["४८२१", { slipId: "4821" }],
    ["48 21", { slipId: "4821" }],
    ["12", {}],
  ] as const)("slipId: %s", (t, out) => expect(parseForField(t, "slipId")).toEqual(out));

  it.each([
    ["O negative", { bloodGroup: "O-" }],
    ["ओ निगेटिव", { bloodGroup: "O-" }],
    ["o nagetive", { bloodGroup: "O-" }],
    ["बी पोसिटिव", { bloodGroup: "B+" }],
    ["AB positiv", { bloodGroup: "AB+" }],
    ["oh negative", { bloodGroup: "O-" }],
    ["0 positive", { bloodGroup: "O+" }],
    ["0 negative", { bloodGroup: "O-" }],
    ["negative", {}],
  ] as const)("bloodGroup: %s", (t, out) => expect(parseForField(t, "bloodGroup")).toEqual(out));
});
