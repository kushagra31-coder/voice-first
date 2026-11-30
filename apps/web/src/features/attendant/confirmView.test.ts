import { describe, expect, it } from "vitest";
import type { RequestFields } from "../types";
import {
  MISSING,
  bloodGroupLabel,
  commitPatch,
  componentLabel,
  componentTitle,
  editStartDraft,
  fieldAriaLabel,
  fieldPatch,
  fieldValueText,
  isDraftValid,
  isValidSlip,
  sentenceWord,
  slipDraftDigits,
  ticketGlyph,
  ticketLine,
  ticketParts,
  unitsPhrase,
} from "./confirmView";

const FULL: Partial<RequestFields> = {
  bloodGroup: "A-",
  units: 2,
  component: "plasma",
  slipId: "8231",
};

describe("labels", () => {
  it("spells out blood groups and components for the sentence", () => {
    expect(bloodGroupLabel("A-")).toBe("A negative");
    expect(bloodGroupLabel("O+")).toBe("O positive");
    expect(bloodGroupLabel("AB-")).toBe("AB negative");
    expect(componentLabel("whole_blood")).toBe("whole blood");
    expect(componentTitle("whole_blood")).toBe("Whole blood");
    expect(componentTitle("platelets")).toBe("Platelets");
  });

  it("pluralises units", () => {
    expect(unitsPhrase(1)).toBe("1 unit");
    expect(unitsPhrase(2)).toBe("2 units");
    expect(unitsPhrase(6)).toBe("6 units");
  });
});

describe("sentence words", () => {
  it("shows each value as the tappable word", () => {
    expect(sentenceWord("units", FULL)).toBe("2 units");
    expect(sentenceWord("bloodGroup", FULL)).toBe("A negative");
    expect(sentenceWord("component", FULL)).toBe("plasma");
    expect(sentenceWord("slipId", FULL)).toBe("8231");
  });

  it("uses the dash for a missing value", () => {
    expect(sentenceWord("units", {})).toBe(MISSING);
    expect(sentenceWord("bloodGroup", {})).toBe(MISSING);
    expect(sentenceWord("component", {})).toBe(MISSING);
    expect(sentenceWord("slipId", {})).toBe(MISSING);
  });

  it("builds aria labels that name the field and its value", () => {
    expect(fieldAriaLabel("units", FULL)).toBe("Units: 2, change");
    expect(fieldAriaLabel("bloodGroup", FULL)).toBe("Blood group: A negative, change");
    expect(fieldAriaLabel("slipId", {})).toBe("Slip number: not set, change");
    expect(fieldValueText("units", {})).toBeNull();
  });
});

describe("ticket", () => {
  it("uses the real minus sign in the glyph", () => {
    expect(ticketGlyph(FULL)).toBe("A−");
    expect(ticketGlyph({ bloodGroup: "O+" })).toBe("O+");
    expect(ticketGlyph({})).toBe(MISSING);
  });

  it("summarises units, component and slip on one line", () => {
    expect(ticketLine(FULL)).toBe("2 units · Plasma · Slip 8231");
    expect(ticketLine({ units: 1, component: "whole_blood", slipId: "1234" })).toBe(
      "1 unit · Whole blood · Slip 1234",
    );
    expect(ticketLine({})).toBe(`${MISSING} · ${MISSING} · Slip ${MISSING}`);
  });

  it("gives each part of the line on its own, so each can re-blur alone", () => {
    expect(ticketParts(FULL)).toEqual({ units: "2 units", component: "Plasma", slip: "Slip 8231" });
    expect(ticketParts({ ...FULL, slipId: "1234" }).units).toBe("2 units");
  });
});

describe("slip validation", () => {
  it("accepts 4 to 6 digits only", () => {
    expect(isValidSlip("1234")).toBe(true);
    expect(isValidSlip("123456")).toBe(true);
    expect(isValidSlip("123")).toBe(false);
    expect(isValidSlip("1234567")).toBe(false);
    expect(isValidSlip("12a4")).toBe(false);
    expect(isValidSlip("")).toBe(false);
  });

  it("strips non-digits and caps the draft at six", () => {
    expect(slipDraftDigits("82-31 x")).toBe("8231");
    expect(slipDraftDigits("1234567890")).toBe("123456");
  });
});

describe("picker drafts", () => {
  it("copies only the field being edited", () => {
    expect(fieldPatch("units", FULL)).toEqual({ units: 2 });
    expect(fieldPatch("slipId", FULL)).toEqual({ slipId: "8231" });
  });

  it("starts units at 1 when missing, so the wheel and the draft agree", () => {
    expect(editStartDraft("units", {})).toEqual({ units: 1 });
    expect(editStartDraft("units", FULL)).toEqual({ units: 2 });
    expect(editStartDraft("bloodGroup", {})).toEqual({ bloodGroup: undefined });
  });

  it("validates each field", () => {
    expect(isDraftValid("units", { units: 0 })).toBe(false);
    expect(isDraftValid("units", { units: 7 })).toBe(false);
    expect(isDraftValid("units", { units: 6 })).toBe(true);
    expect(isDraftValid("bloodGroup", {})).toBe(false);
    expect(isDraftValid("bloodGroup", { bloodGroup: "B+" })).toBe(true);
    expect(isDraftValid("component", {})).toBe(false);
    expect(isDraftValid("component", { component: "platelets" })).toBe(true);
    expect(isDraftValid("slipId", { slipId: "123" })).toBe(false);
    expect(isDraftValid("slipId", { slipId: "123456" })).toBe(true);
  });

  it("sends a patch only when a valid value changed", () => {
    expect(commitPatch("units", { units: 3 }, FULL)).toEqual({ units: 3 });
    expect(commitPatch("units", { units: 2 }, FULL)).toBeNull();
    expect(commitPatch("slipId", { slipId: "12" }, FULL)).toBeNull();
    expect(commitPatch("bloodGroup", {}, FULL)).toBeNull();
    expect(commitPatch("component", { component: "whole_blood" }, {})).toEqual({
      component: "whole_blood",
    });
  });
});
