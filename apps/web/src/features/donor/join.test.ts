import { describe, expect, it } from "vitest";
import type { LastDonated } from "@app/shared";
import { buildJoinBody, isIndianMobile, type JoinFormInput } from "./join";

const LOCATION = { lat: 22.72, lng: 75.88 };

function form(overrides: Partial<JoinFormInput> = {}): JoinFormInput {
  return {
    name: "Asha Patil",
    phone: "9876543210",
    bloodGroup: "O+",
    lastDonated: "never",
    language: "mr",
    location: LOCATION,
    ...overrides,
  };
}

describe("buildJoinBody", () => {
  it("builds a valid body from a complete form", () => {
    expect(buildJoinBody(form())).toEqual({
      ok: true,
      body: {
        name: "Asha Patil",
        phone: "+919876543210",
        bloodGroup: "O+",
        lastDonated: "never",
        location: LOCATION,
        language: "mr",
      },
    });
  });

  it("defaults language to hi when it is not given", () => {
    const result = buildJoinBody(form({ language: undefined }));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.body.language).toBe("hi");
  });

  it("rejects a short name", () => {
    const result = buildJoinBody(form({ name: " A " }));
    expect(result.ok).toBe(false);
  });

  it("collapses repeated spaces in the name", () => {
    const result = buildJoinBody(form({ name: "  Asha    Patil " }));
    expect(result.ok && result.body.name).toBe("Asha Patil");
  });

  it("rejects a 9-digit phone", () => {
    const result = buildJoinBody(form({ phone: "987654321" }));
    expect(result).toEqual({ ok: false, error: "Mobile number must be 10 digits." });
  });

  it("rejects a phone starting with 5", () => {
    const result = buildJoinBody(form({ phone: "5876543210" }));
    expect(result).toEqual({ ok: false, error: "Indian mobile numbers start with 6, 7, 8 or 9." });
  });

  it("accepts spaces and dashes in the phone", () => {
    const spaced = buildJoinBody(form({ phone: " 98765 43210 " }));
    const dashed = buildJoinBody(form({ phone: "98765-43210" }));
    expect(spaced.ok && spaced.body.phone).toBe("+919876543210");
    expect(dashed.ok && dashed.body.phone).toBe("+919876543210");
  });

  it("accepts a pasted +91 prefix", () => {
    const result = buildJoinBody(form({ phone: "+91 98765 43210" }));
    expect(result.ok && result.body.phone).toBe("+919876543210");
  });

  it("rejects a missing location", () => {
    const result = buildJoinBody(form({ location: null }));
    expect(result).toEqual({ ok: false, error: "Share your location to continue." });
  });

  it("rejects a missing blood group", () => {
    const result = buildJoinBody(form({ bloodGroup: null }));
    expect(result).toEqual({ ok: false, error: "Choose your blood group." });
  });

  it("rejects a missing last-donated answer", () => {
    const result = buildJoinBody(form({ lastDonated: null }));
    expect(result).toEqual({ ok: false, error: "Choose when you last donated." });
  });

  it.each<LastDonated>(["never", "lt3m", "3to6m", "gt6m"])("passes lastDonated %s through", (value) => {
    const result = buildJoinBody(form({ lastDonated: value }));
    expect(result.ok && result.body.lastDonated).toBe(value);
  });
});

describe("isIndianMobile", () => {
  it("accepts 10 digits starting with 6 to 9", () => {
    expect(isIndianMobile("6123456789")).toBe(true);
    expect(isIndianMobile("9876543210")).toBe(true);
  });

  it("rejects other lengths and leading digits", () => {
    expect(isIndianMobile("987654321")).toBe(false);
    expect(isIndianMobile("5876543210")).toBe(false);
    expect(isIndianMobile("98765432100")).toBe(false);
  });
});
