import { describe, expect, it } from "vitest";
import { etaMinutes, maskPhone } from "./utils";
import { CreateRequestBodySchema } from "./schemas";

describe("maskPhone", () => {
  it("masks Indian numbers", () => expect(maskPhone("+919000000001")).toBe("+91 90•••••001"));
  it("handles unknown formats", () => expect(maskPhone("12345")).toBe("•••345"));
});

describe("etaMinutes", () => {
  it("is distance * 4 + 5, rounded", () => expect(etaMinutes(1.2)).toBe(10));
});

describe("CreateRequestBodySchema", () => {
  const base = { hospitalSlug: "my-hospital", bloodGroup: "O-", units: 2, component: "whole_blood" } as const;

  it("applies defaults", () => {
    const r = CreateRequestBodySchema.parse({ ...base, slipId: "4821" });
    expect(r).toMatchObject({ attendantPhone: null, location: null, demoMode: false, language: "hi", transcript: "" });
  });

  it("rejects bad slip ids", () => {
    expect(CreateRequestBodySchema.safeParse({ ...base, slipId: "12" }).success).toBe(false);
  });
});
