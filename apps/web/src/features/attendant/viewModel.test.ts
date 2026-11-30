import { describe, expect, it } from "vitest";
import type { AlertSummaryDTO, RequestDTO } from "@app/shared";
import {
  alertStatusView,
  buildClarifySummaryChips,
  clarifyKicker,
  clarifyQuestion,
  closedHeadline,
  computeRadarDots,
  dispatchSummaryLine,
  formatBloodGroupSymbol,
  formatDuration,
  formatPhoneDisplay,
  formatUnits,
  formatUnneededNote,
  normalizeIndianPhone,
} from "./viewModel";

function makeAlert(overrides: Partial<AlertSummaryDTO> = {}): AlertSummaryDTO {
  return {
    id: "alert_1",
    donor: { id: "d1", name: "Rahul Verma", bloodGroup: "O-", language: "hi" },
    distanceKm: 1.2,
    etaMinutes: 10,
    status: "sent",
    progress: "none",
    phone: null,
    phoneMasked: "+91 90•••••001",
    channel: "whatsapp",
    simulated: true,
    callPlacedAt: null,
    respondedAt: null,
    ...overrides,
  };
}

function makeRequest(overrides: Partial<RequestDTO> = {}): RequestDTO {
  return {
    id: "req_1",
    code: "BR-4821",
    hospital: { id: "h1", slug: "my-hospital", name: "MY Hospital" },
    bloodGroup: "O-",
    units: 2,
    component: "whole_blood",
    slipId: "4821",
    transcript: "2 unit O negative",
    language: "hi",
    attendantPhoneMasked: null,
    status: "alerting",
    verification: "verified",
    locationCheck: "demo_bypass",
    funnel: { groupInCity: 5, within5km: 4, eligible: 3, alerted: 3 },
    confirmedCount: 1,
    alerts: [],
    createdAt: "2026-11-30T10:00:00.000Z",
    updatedAt: "2026-11-30T10:04:12.000Z",
    closedAt: null,
    ...overrides,
  };
}

describe("viewModel helpers", () => {
  it("formats blood group symbols with typographic minus", () => {
    expect(formatBloodGroupSymbol("O-")).toBe("O\u2212");
    expect(formatBloodGroupSymbol("AB-")).toBe("AB\u2212");
    expect(formatBloodGroupSymbol("B+")).toBe("B+");
  });

  it("formats units singular and plural", () => {
    expect(formatUnits(1)).toBe("1 unit");
    expect(formatUnits(2)).toBe("2 units");
  });

  it("formats 10-digit +91 phones and leaves masked phones untouched", () => {
    expect(formatPhoneDisplay("+919000000001")).toBe("+91 90000 00001");
    expect(formatPhoneDisplay("+91 90•••••002")).toBe("+91 90•••••002");
  });

  it("formats duration between ISO timestamps", () => {
    expect(formatDuration("2026-11-30T10:00:00.000Z", null)).toBeNull();
    expect(formatDuration("bad", "2026-11-30T10:00:10.000Z")).toBeNull();
    expect(formatDuration("2026-11-30T10:01:00.000Z", "2026-11-30T10:00:00.000Z")).toBeNull();
    expect(formatDuration("2026-11-30T10:00:00.000Z", "2026-11-30T10:00:45.000Z")).toBe("45 s");
    expect(formatDuration("2026-11-30T10:00:00.000Z", "2026-11-30T10:03:00.000Z")).toBe("3 min");
    expect(formatDuration("2026-11-30T10:00:00.000Z", "2026-11-30T10:04:12.000Z")).toBe("4 min 12 s");
  });

  it("maps clarifying questions and kickers", () => {
    expect(clarifyQuestion("bloodGroup")).toBe("Which blood group?");
    expect(clarifyQuestion("units")).toBe("How many units?");
    expect(clarifyQuestion("component")).toBe("Whole blood, platelets or plasma?");
    expect(clarifyQuestion("slipId")).toBe("Blood bank slip number?");
    expect(clarifyQuestion(null)).toBe("One quick question");

    expect(clarifyKicker("noise")).toBe("Too noisy \u2014 tap or speak again");
    expect(clarifyKicker("notUnderstood")).toBe("Didn't catch that");
    expect(clarifyKicker("micDenied")).toBe("Mic is off \u2014 tap an option");
    expect(clarifyKicker("ask_component")).toBe("One quick question");
    expect(clarifyKicker(null)).toBe("One quick question");
  });

  it("builds clarifying summary chips omitting the active askField when empty", () => {
    const chips = buildClarifySummaryChips({ bloodGroup: "O-", units: 2 }, "component");
    expect(chips).toEqual([
      { key: "bloodGroup", label: "O\u2212", filled: true },
      { key: "units", label: "2 units", filled: true },
      { key: "slipId", label: "Slip?", filled: false },
    ]);

    const allFilled = buildClarifySummaryChips(
      { bloodGroup: "A+", units: 1, component: "platelets", slipId: "4821" },
      "slipId",
    );
    expect(allFilled).toEqual([
      { key: "bloodGroup", label: "A+", filled: true },
      { key: "units", label: "1 unit", filled: true },
      { key: "component", label: "Platelets", filled: true },
      { key: "slipId", label: "Slip 4821", filled: true },
    ]);
  });

  it("maps alert status and progress to display labels and tones", () => {
    expect(alertStatusView(makeAlert({ status: "sent", callPlacedAt: null }))).toEqual({
      label: "Alerted",
      tone: "alerted",
    });
    expect(alertStatusView(makeAlert({ status: "sent", callPlacedAt: "2026-11-30T10:01:00.000Z" }))).toEqual({
      label: "Called",
      tone: "alerted",
    });
    expect(alertStatusView(makeAlert({ status: "accepted", progress: "none" }))).toEqual({
      label: "Coming",
      tone: "coming",
    });
    expect(alertStatusView(makeAlert({ status: "accepted", progress: "arrived" }))).toEqual({
      label: "Arrived",
      tone: "coming",
    });
    expect(alertStatusView(makeAlert({ status: "accepted", progress: "donated" }))).toEqual({
      label: "Donated",
      tone: "coming",
    });
    expect(alertStatusView(makeAlert({ status: "declined" }))).toEqual({
      label: "Declined",
      tone: "declined",
    });
    expect(alertStatusView(makeAlert({ status: "cancelled" }))).toEqual({
      label: "Not needed",
      tone: "declined",
    });
  });

  it("computes bounded radar dot coordinates and states", () => {
    const dots = computeRadarDots([
      makeAlert({ id: "a1", distanceKm: 0.2, status: "accepted" }),
      makeAlert({ id: "a2", distanceKm: 5.5, status: "sent" }),
      makeAlert({ id: "a3", distanceKm: 3.0, status: "declined" }),
    ]);
    expect(dots).toHaveLength(3);
    expect(dots[0].state).toBe("ok");
    expect(dots[0].delaySec).toBe(0);
    expect(dots[1].state).toBe("alerted");
    expect(dots[1].delaySec).toBe(0.5);
    expect(dots[2].state).toBe("dim");
    for (const d of dots) {
      expect(d.leftPct).toBeGreaterThanOrEqual(5);
      expect(d.leftPct).toBeLessThanOrEqual(95);
      expect(d.topPct).toBeGreaterThanOrEqual(5);
      expect(d.topPct).toBeLessThanOrEqual(95);
    }
  });

  it("formats dispatch summary line with or without a request", () => {
    expect(dispatchSummaryLine(makeRequest(), {})).toBe("O\u2212 \u00B7 2 units \u00B7 3 donors alerted");
    expect(
      dispatchSummaryLine(
        makeRequest({ units: 1, funnel: { groupInCity: 1, within5km: 1, eligible: 1, alerted: 1 } }),
        {},
      ),
    ).toBe("O\u2212 \u00B7 1 unit \u00B7 1 donor alerted");
    expect(dispatchSummaryLine(null, { bloodGroup: "B-", units: 3 })).toBe("B\u2212 \u00B7 3 units");
    expect(dispatchSummaryLine(null, {})).toBe("");
  });

  it("computes closed headlines and unneeded donor notes", () => {
    expect(closedHeadline(2, "fulfilled")).toBe("2 donors on the way");
    expect(closedHeadline(1, "fulfilled")).toBe("1 donor on the way");
    expect(closedHeadline(0, "fulfilled")).toBe("Request closed");
    expect(closedHeadline(2, "completed")).toBe("Donation complete");

    expect(formatUnneededNote([makeAlert({ status: "accepted" })])).toBeNull();
    expect(
      formatUnneededNote([
        makeAlert({ id: "a1", status: "cancelled", donor: { id: "d1", name: "Imran Sheikh", bloodGroup: "O-", language: "hi" } }),
      ]),
    ).toBe("Imran Sheikh was not needed.");
    expect(
      formatUnneededNote([
        makeAlert({ id: "a1", status: "cancelled", donor: { id: "d1", name: "Imran Sheikh", bloodGroup: "O-", language: "hi" } }),
        makeAlert({ id: "a2", status: "cancelled", donor: { id: "d2", name: "Priya Patil", bloodGroup: "O-", language: "mr" } }),
      ]),
    ).toBe("Imran Sheikh and Priya Patil were not needed.");
    expect(
      formatUnneededNote([
        makeAlert({ id: "a1", status: "cancelled", donor: { id: "d1", name: "Imran Sheikh", bloodGroup: "O-", language: "hi" } }),
        makeAlert({ id: "a2", status: "cancelled", donor: { id: "d2", name: "Priya Patil", bloodGroup: "O-", language: "mr" } }),
        makeAlert({ id: "a3", status: "cancelled", donor: { id: "d3", name: "Rahul Verma", bloodGroup: "O-", language: "hi" } }),
      ]),
    ).toBe("Imran Sheikh and 2 others were not needed.");
  });

  it("normalizes valid Indian mobile numbers and rejects invalid ones", () => {
    expect(normalizeIndianPhone("9876543210")).toBe("+919876543210");
    expect(normalizeIndianPhone("+91 98765-43210")).toBe("+919876543210");
    expect(normalizeIndianPhone("5876543210")).toBeNull();
    expect(normalizeIndianPhone("12345")).toBeNull();
  });
});
