// OWNER: Adarsh. Agents must NOT edit this file. Make the implementation pass it.
import { describe, expect, it, vi } from "vitest";
import { createActor, fromPromise, waitFor } from "xstate";
import type { HospitalDTO, RequestDTO } from "@app/shared";
import type { CreateRequestInput, SavePhoneInput } from "../types";
import { attendantMachine } from "./machine";

const MY: HospitalDTO = {
  id: "h1", slug: "my-hospital", name: "MY Hospital", city: "Indore", address: "M.G. Road, Indore",
  location: { lat: 22.7146, lng: 75.8813 }, bloodBankPhone: "+910000000001", mapsUrl: "https://maps.google.com/?q=22.7146,75.8813",
};
const CHL: HospitalDTO = { ...MY, id: "h3", slug: "chl-hospital", name: "CHL Hospital" };

function requestDTO(over: Partial<RequestDTO> = {}): RequestDTO {
  return {
    id: "r1", code: "BR-4821", hospital: { id: "h1", slug: "my-hospital", name: "MY Hospital" },
    bloodGroup: "O-", units: 2, component: "whole_blood", slipId: "4821", transcript: "", language: "hi",
    attendantPhoneMasked: null, status: "alerting", verification: "verified", locationCheck: "demo_bypass",
    funnel: { groupInCity: 5, within5km: 4, eligible: 3, alerted: 3 }, confirmedCount: 0, alerts: [],
    createdAt: "2026-11-29T10:00:00.000Z", updatedAt: "2026-11-29T10:00:00.000Z", closedAt: null, ...over,
  };
}

function accepted(n: number) {
  return Array.from({ length: n }, (_, i) => ({
    id: `a${i}`, donor: { id: `d${i}`, name: i === 0 ? "Rahul Verma" : `Donor ${i}`, bloodGroup: "O-" as const, language: "hi" as const },
    distanceKm: 1.2, etaMinutes: 10, status: "accepted" as const, progress: "none" as const, phone: "+919000000001",
    phoneMasked: "+91 90•••••001", channel: "whatsapp" as const, simulated: true, callPlacedAt: null, respondedAt: null,
  }));
}

function start(opts: { createRequest?: (i: CreateRequestInput) => Promise<RequestDTO>; savePhone?: (i: SavePhoneInput) => Promise<RequestDTO> } = {}) {
  const createRequest = vi.fn(opts.createRequest ?? (async () => requestDTO()));
  const savePhone = vi.fn(opts.savePhone ?? (async () => requestDTO({ attendantPhoneMasked: "+91 98•••••210" })));
  const machine = attendantMachine.provide({
    actors: {
      createRequest: fromPromise(({ input }: { input: CreateRequestInput }) => createRequest(input)),
      savePhone: fromPromise(({ input }: { input: SavePhoneInput }) => savePhone(input)),
    },
  });
  const actor = createActor(machine, { input: { demoMode: true } }).start();
  actor.send({ type: "HOSPITALS_LOADED", hospitals: [MY, CHL] });
  return { actor, createRequest, savePhone };
}

function startAtHospital(opts?: Parameters<typeof start>[0]) {
  const s = start(opts);
  s.actor.send({ type: "HOSPITAL_RESOLVED", hospital: MY, gpsDenied: false, location: { lat: 22.7146, lng: 75.8813 } });
  return s;
}

async function toConfirming(actor: ReturnType<typeof start>["actor"]) {
  actor.send({ type: "TAP_MIC" });
  actor.send({ type: "TRANSCRIPT", text: "2 unit O negative whole blood slip 4821" });
  expect(actor.getSnapshot().matches("confirming")).toBe(true);
}

async function toLive(actor: ReturnType<typeof start>["actor"]) {
  await toConfirming(actor);
  actor.send({ type: "TAP_YES" });
  await waitFor(actor, (s) => s.matches({ dispatching: "live" }));
}

describe("idle + hospital", () => {
  it("starts idle with an empty context", () => {
    const { actor } = start();
    const s = actor.getSnapshot();
    expect(s.matches("idle")).toBe(true);
    expect(s.context.fields).toEqual({});
    expect(s.context.demoMode).toBe(true);
    expect(s.context.showTapGrid).toBe(false);
  });

  it("welcomes once the hospital is resolved", () => {
    const { actor } = startAtHospital();
    const c = actor.getSnapshot().context;
    expect(c.hospital?.slug).toBe("my-hospital");
    expect(c.location).toEqual({ lat: 22.7146, lng: 75.8813 });
    expect(c.prompt?.key).toBe("welcome");
    expect(c.prompt?.params?.hospital).toBe("MY Hospital");
  });

  it("asks for the hospital by voice when GPS is denied, and resolves it from speech", () => {
    const { actor } = start();
    actor.send({ type: "HOSPITAL_RESOLVED", hospital: null, gpsDenied: true, location: null });
    expect(actor.getSnapshot().context.prompt?.key).toBe("askHospital");
    actor.send({ type: "TAP_MIC" });
    expect(actor.getSnapshot().matches("idle")).toBe(true); // no hospital yet → cannot start
    actor.send({ type: "TRANSCRIPT", text: "kuch nahi pata" });
    expect(actor.getSnapshot().context.prompt?.key).toBe("hospitalNotFound");
    actor.send({ type: "TRANSCRIPT", text: "CHL hospital mein hoon" });
    expect(actor.getSnapshot().context.hospital?.slug).toBe("chl-hospital");
    expect(actor.getSnapshot().context.prompt?.key).toBe("welcome");
  });

  it("TAP_MIC starts listening", () => {
    const { actor } = startAtHospital();
    actor.send({ type: "TAP_MIC" });
    expect(actor.getSnapshot().matches("listening")).toBe(true);
  });

  it("STOP while listening returns to idle", () => {
    const { actor } = startAtHospital();
    actor.send({ type: "TAP_MIC" });
    actor.send({ type: "STOP" });
    expect(actor.getSnapshot().matches("idle")).toBe(true);
  });
});

describe("listening → clarifying → confirming", () => {
  it("goes straight to confirming when all four fields are spoken", async () => {
    const { actor } = startAtHospital();
    await toConfirming(actor);
    const c = actor.getSnapshot().context;
    expect(c.fields).toEqual({ bloodGroup: "O-", units: 2, component: "whole_blood", slipId: "4821" });
    expect(c.prompt?.key).toBe("confirm");
    expect(actor.getSnapshot().matches({ confirming: "ask" })).toBe(true);
  });

  it("asks one missing field at a time, in order", () => {
    const { actor } = startAtHospital();
    actor.send({ type: "TAP_MIC" });
    actor.send({ type: "TRANSCRIPT", text: "MY Hospital mein 2 unit O negative chahiye" });
    let s = actor.getSnapshot();
    expect(s.matches("clarifying")).toBe(true);
    expect(s.context.askField).toBe("component");
    expect(s.context.prompt?.key).toBe("ask_component");
    expect(s.context.language).toBe("hi");

    actor.send({ type: "TRANSCRIPT", text: "whole blood" });
    s = actor.getSnapshot();
    expect(s.context.askField).toBe("slipId");
    expect(s.context.prompt?.key).toBe("ask_slipId");

    actor.send({ type: "TRANSCRIPT", text: "slip number 4821" });
    s = actor.getSnapshot();
    expect(s.matches("confirming")).toBe(true);
    expect(s.context.fields).toEqual({ bloodGroup: "O-", units: 2, component: "whole_blood", slipId: "4821" });
  });

  it("asks an ambiguous field before missing ones", () => {
    const { actor } = startAtHospital();
    actor.send({ type: "TAP_MIC" });
    actor.send({ type: "TRANSCRIPT", text: "blood group B chahiye 2 unit whole blood slip 4821" });
    const s = actor.getSnapshot();
    expect(s.context.askField).toBe("bloodGroup");
    expect(s.context.prompt?.key).toBe("ask_bloodGroup");
  });

  it("keeps all final transcripts joined with ' | '", () => {
    const { actor } = startAtHospital();
    actor.send({ type: "TAP_MIC" });
    actor.send({ type: "TRANSCRIPT", text: "2 unit O negative" });
    actor.send({ type: "TRANSCRIPT", text: "whole blood" });
    expect(actor.getSnapshot().context.transcript).toBe("2 unit O negative | whole blood");
  });

  it("TAP_GROUP fills the blood group from the fallback grid", () => {
    const { actor } = startAtHospital();
    actor.send({ type: "TAP_MIC" });
    actor.send({ type: "TRANSCRIPT", text: "2 unit whole blood slip 4821" });
    expect(actor.getSnapshot().context.askField).toBe("bloodGroup");
    actor.send({ type: "TAP_GROUP", bloodGroup: "AB+" });
    expect(actor.getSnapshot().matches("confirming")).toBe(true);
    expect(actor.getSnapshot().context.fields.bloodGroup).toBe("AB+");
  });
});

describe("noise, confidence and fallbacks", () => {
  it("low confidence (0 < c < 0.75) never guesses; second failure shows the tap grid", () => {
    const { actor } = startAtHospital();
    actor.send({ type: "TAP_MIC" });
    actor.send({ type: "TRANSCRIPT", text: "2 unit O negative", confidence: 0.5 });
    let c = actor.getSnapshot().context;
    expect(c.fields).toEqual({});
    expect(c.failures).toBe(1);
    expect(c.prompt?.key).toBe("noise");
    expect(c.showTapGrid).toBe(false);
    actor.send({ type: "TRANSCRIPT", text: "2 unit O negative", confidence: 0.4 });
    c = actor.getSnapshot().context;
    expect(c.failures).toBe(2);
    expect(c.showTapGrid).toBe(true);
    expect(actor.getSnapshot().matches("listening")).toBe(true);
  });

  it("confidence 0 or missing means unknown, not low", () => {
    const { actor } = startAtHospital();
    actor.send({ type: "TAP_MIC" });
    actor.send({ type: "TRANSCRIPT", text: "2 unit O negative", confidence: 0 });
    expect(actor.getSnapshot().context.fields).toEqual({ bloodGroup: "O-", units: 2 });
  });

  it("a successful parse resets the failure counter but keeps the tap grid visible", () => {
    const { actor } = startAtHospital();
    actor.send({ type: "TAP_MIC" });
    actor.send({ type: "NOISE" });
    actor.send({ type: "NOISE" });
    expect(actor.getSnapshot().context.showTapGrid).toBe(true);
    actor.send({ type: "TRANSCRIPT", text: "O negative" });
    expect(actor.getSnapshot().context.failures).toBe(0);
    expect(actor.getSnapshot().context.showTapGrid).toBe(true);
  });

  it("an utterance with nothing useful counts as a failure and says 'not understood' (not 'noise')", () => {
    const { actor } = startAtHospital();
    actor.send({ type: "TAP_MIC" });
    actor.send({ type: "TRANSCRIPT", text: "jaldi kijiye please" });
    expect(actor.getSnapshot().context.failures).toBe(1);
    expect(actor.getSnapshot().context.prompt?.key).toBe("notUnderstood");
  });

  it("'not understood' while clarifying carries the field being asked, so it can be re-asked", () => {
    const { actor } = startAtHospital();
    actor.send({ type: "TAP_MIC" });
    actor.send({ type: "TRANSCRIPT", text: "2 unit O negative" });
    actor.send({ type: "TRANSCRIPT", text: "hello hello" });
    expect(actor.getSnapshot().context.prompt).toMatchObject({ key: "notUnderstood", params: { field: "component" } });
  });

  it("is lenient for the field just asked ('plate' after asking for the component)", () => {
    const { actor } = startAtHospital();
    actor.send({ type: "TAP_MIC" });
    actor.send({ type: "TRANSCRIPT", text: "2 unit O negative" });
    expect(actor.getSnapshot().context.askField).toBe("component");
    actor.send({ type: "TRANSCRIPT", text: "plate" });
    expect(actor.getSnapshot().context.fields.component).toBe("platelets");
    expect(actor.getSnapshot().context.askField).toBe("slipId");
    actor.send({ type: "TRANSCRIPT", text: "48 21" });
    expect(actor.getSnapshot().matches("confirming")).toBe(true);
  });

  it("mic permission denied shows the tap grid immediately", () => {
    const { actor } = startAtHospital();
    actor.send({ type: "TAP_MIC" });
    actor.send({ type: "STT_ERROR", error: "not-allowed" });
    const c = actor.getSnapshot().context;
    expect(c.prompt?.key).toBe("micDenied");
    expect(c.showTapGrid).toBe(true);
  });

  it("prompt id increments even when the same key repeats", () => {
    const { actor } = startAtHospital();
    actor.send({ type: "TAP_MIC" });
    actor.send({ type: "NOISE" });
    const first = actor.getSnapshot().context.prompt!.id;
    actor.send({ type: "NOISE" });
    expect(actor.getSnapshot().context.prompt!.id).toBeGreaterThan(first);
  });
});

describe("confirming", () => {
  it("unclear answer asks again for Haan/Nahi", async () => {
    const { actor } = startAtHospital();
    await toConfirming(actor);
    actor.send({ type: "TRANSCRIPT", text: "kya?" });
    expect(actor.getSnapshot().matches({ confirming: "ask" })).toBe(true);
    expect(actor.getSnapshot().context.prompt?.key).toBe("sayYesNo");
  });

  it("'Nahi' → asks what to change → re-captures only that field", async () => {
    const { actor } = startAtHospital();
    await toConfirming(actor);
    actor.send({ type: "TRANSCRIPT", text: "nahi" });
    expect(actor.getSnapshot().matches({ confirming: "chooseField" })).toBe(true);
    expect(actor.getSnapshot().context.prompt?.key).toBe("whatToChange");

    actor.send({ type: "TRANSCRIPT", text: "unit galat hai" });
    let s = actor.getSnapshot();
    expect(s.matches("clarifying")).toBe(true);
    expect(s.context.askField).toBe("units");
    expect(s.context.fields.units).toBeUndefined();
    expect(s.context.fields.bloodGroup).toBe("O-");

    actor.send({ type: "TRANSCRIPT", text: "3 unit" });
    s = actor.getSnapshot();
    expect(s.matches("confirming")).toBe(true);
    expect(s.context.fields.units).toBe(3);
  });

  it("speaking a new value while choosing a field applies it directly", async () => {
    const { actor } = startAtHospital();
    await toConfirming(actor);
    actor.send({ type: "TAP_NO" });
    actor.send({ type: "TRANSCRIPT", text: "B positive" });
    expect(actor.getSnapshot().matches({ confirming: "ask" })).toBe(true);
    expect(actor.getSnapshot().context.fields.bloodGroup).toBe("B+");
  });

  it("TAP_FIELD clears that field and asks for it", async () => {
    const { actor } = startAtHospital();
    await toConfirming(actor);
    actor.send({ type: "TAP_NO" });
    actor.send({ type: "TAP_FIELD", field: "slipId" });
    expect(actor.getSnapshot().context.askField).toBe("slipId");
    expect(actor.getSnapshot().context.fields.slipId).toBeUndefined();
  });
});

describe("dispatching", () => {
  it("'Haan' sends the request with the right input and starts the phone step", async () => {
    const { actor, createRequest } = startAtHospital();
    await toConfirming(actor);
    actor.send({ type: "TRANSCRIPT", text: "haan ji" });
    await waitFor(actor, (s) => s.matches({ dispatching: "live" }));
    expect(createRequest).toHaveBeenCalledWith({
      hospitalSlug: "my-hospital",
      fields: { bloodGroup: "O-", units: 2, component: "whole_blood", slipId: "4821" },
      transcript: "2 unit O negative whole blood slip 4821 | haan ji",
      language: "en",
      location: { lat: 22.7146, lng: 75.8813 },
      demoMode: true,
    });
    const c = actor.getSnapshot().context;
    expect(c.request?.id).toBe("r1");
    expect(c.prompt?.key).toBe("alerting");
    expect(c.prompt?.params?.alerted).toBe(3);
    expect(c.phoneStep).toBe("asking");
  });

  it("API failure returns to confirming with an error", async () => {
    const { actor } = startAtHospital({ createRequest: async () => { throw new Error("Duplicate slip"); } });
    await toConfirming(actor);
    actor.send({ type: "TAP_YES" });
    await waitFor(actor, (s) => s.matches("confirming"));
    expect(actor.getSnapshot().context.prompt?.key).toBe("dispatchFailed");
    expect(actor.getSnapshot().context.error).toBe("Duplicate slip");
  });

  it("collects the attendant phone by voice with read-back", async () => {
    const { actor, savePhone } = startAtHospital();
    await toLive(actor);
    actor.send({ type: "TRANSCRIPT", text: "98765 43210" });
    let c = actor.getSnapshot().context;
    expect(c.phoneStep).toBe("confirming");
    expect(c.pendingPhone).toBe("+919876543210");
    expect(c.prompt?.key).toBe("confirmPhone");
    actor.send({ type: "TRANSCRIPT", text: "haan" });
    await waitFor(actor, (s) => s.context.phoneStep === "done");
    expect(savePhone).toHaveBeenCalledWith({ requestId: "r1", phone: "+919876543210" });
    c = actor.getSnapshot().context;
    expect(c.prompt?.key).toBe("phoneSaved");
    expect(c.request?.attendantPhoneMasked).toBe("+91 98•••••210");
  });

  it("'Nahi' on phone read-back asks again", async () => {
    const { actor } = startAtHospital();
    await toLive(actor);
    actor.send({ type: "TRANSCRIPT", text: "9876543210" });
    actor.send({ type: "TRANSCRIPT", text: "nahi" });
    expect(actor.getSnapshot().context.phoneStep).toBe("asking");
    expect(actor.getSnapshot().context.prompt?.key).toBe("askPhone");
  });

  it("phone step can be skipped by voice or tap", async () => {
    const a = startAtHospital();
    await toLive(a.actor);
    a.actor.send({ type: "TRANSCRIPT", text: "nahi" });
    expect(a.actor.getSnapshot().context.phoneStep).toBe("skipped");
    expect(a.actor.getSnapshot().context.prompt?.key).toBe("phoneSkipped");

    const b = startAtHospital();
    await toLive(b.actor);
    b.actor.send({ type: "SKIP_PHONE" });
    expect(b.actor.getSnapshot().context.phoneStep).toBe("skipped");
  });

  it("TAP_PHONE saves a typed number", async () => {
    const { actor, savePhone } = startAtHospital();
    await toLive(actor);
    actor.send({ type: "TAP_PHONE", phone: "+919876543210" });
    await waitFor(actor, (s) => s.context.phoneStep === "done");
    expect(savePhone).toHaveBeenCalledWith({ requestId: "r1", phone: "+919876543210" });
  });

  it("announces each newly accepted donor once", async () => {
    const { actor } = startAtHospital();
    await toLive(actor);
    actor.send({ type: "REQUEST_UPDATED", request: requestDTO({ confirmedCount: 1, alerts: accepted(1) }) });
    let c = actor.getSnapshot().context;
    expect(c.prompt?.key).toBe("donorAccepted");
    expect(c.prompt?.params).toMatchObject({ name: "Rahul Verma", eta: 10 });
    expect(c.announcedAccepted).toBe(1);
    const id = c.prompt!.id;
    actor.send({ type: "REQUEST_UPDATED", request: requestDTO({ confirmedCount: 1, alerts: accepted(1) }) });
    c = actor.getSnapshot().context;
    expect(c.prompt!.id).toBe(id); // same data → no new announcement
  });

  it("closes when the request is fulfilled", async () => {
    const { actor } = startAtHospital();
    await toLive(actor);
    actor.send({ type: "REQUEST_UPDATED", request: requestDTO({ confirmedCount: 2, status: "fulfilled", alerts: accepted(2) }) });
    const s = actor.getSnapshot();
    expect(s.matches("closed")).toBe(true);
    expect(s.context.prompt?.key).toBe("closed");
  });

  it("RESET from closed starts a fresh request at the same hospital", async () => {
    const { actor } = startAtHospital();
    await toLive(actor);
    actor.send({ type: "REQUEST_UPDATED", request: requestDTO({ confirmedCount: 2, status: "fulfilled", alerts: accepted(2) }) });
    actor.send({ type: "RESET" });
    const s = actor.getSnapshot();
    expect(s.matches("idle")).toBe(true);
    expect(s.context.fields).toEqual({});
    expect(s.context.request).toBeNull();
    expect(s.context.showTapGrid).toBe(false);
    expect(s.context.hospital?.slug).toBe("my-hospital");
  });
});

describe("a complete sentence at middling confidence", () => {
  it("is accepted (0.5 <= c < 0.75) and goes to confirming; the attendant can still fix a word there", () => {
    const { actor } = startAtHospital();
    actor.send({ type: "TAP_MIC" });
    actor.send({ type: "TRANSCRIPT", text: "O negative 2 units platelets slip 4821", confidence: 0.6 });
    const s = actor.getSnapshot();
    expect(s.matches("confirming")).toBe(true);
    expect(s.context.fields).toEqual({ bloodGroup: "O-", units: 2, component: "platelets", slipId: "4821" });
  });

  it("is still rejected below 0.5", () => {
    const { actor } = startAtHospital();
    actor.send({ type: "TAP_MIC" });
    actor.send({ type: "TRANSCRIPT", text: "O negative 2 units platelets slip 4821", confidence: 0.4 });
    expect(actor.getSnapshot().matches("listening")).toBe(true);
    expect(actor.getSnapshot().context.fields).toEqual({});
  });
});
