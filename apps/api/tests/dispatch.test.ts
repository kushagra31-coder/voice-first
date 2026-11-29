import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { config } from "../src/config";
import { Types } from "mongoose";
import { Activity } from "../src/models/Activity";
import { Alert } from "../src/models/Alert";
import { Donor } from "../src/models/Donor";
import { resetAndSeed } from "../src/seed/run";
import { startTestDb, stopTestDb } from "./helpers/db";

function body(overrides: Record<string, unknown> = {}) {
  return {
    hospitalSlug: "my-hospital",
    bloodGroup: "O-",
    units: 2,
    component: "whole_blood",
    slipId: "4821",
    transcript: "test",
    language: "hi",
    attendantPhone: null,
    location: null,
    demoMode: true,
    ...overrides,
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("dispatch (B07)", () => {
  beforeAll(startTestDb);
  afterAll(async () => {
    config.autoVerify = true;
    config.callFallbackSeconds = 45;
    config.demoAutoAccept = false;
    await stopTestDb();
  });
  beforeEach(async () => {
    await resetAndSeed();
    config.autoVerify = true;
    config.callFallbackSeconds = 1;
    config.demoAutoAccept = false;
  });

  it("creates 3 sent alerts with funnel 5/4/3/3 for an O- request", async () => {
    const res = await request(createApp()).post("/api/requests").send(body());
    expect(res.status).toBe(201);
    expect(res.body.funnel).toEqual({ groupInCity: 5, within5km: 4, eligible: 3, alerted: 3 });
    expect(res.body.alerts).toHaveLength(3);
    for (const a of res.body.alerts) expect(a.status).toBe("sent");
  });

  it("places a simulated voice call after the fallback delay", async () => {
    const res = await request(createApp()).post("/api/requests").send(body());
    const id = res.body.id as string;
    await sleep(1800);
    const after = await request(createApp()).get(`/api/requests/${id}`);
    for (const a of after.body.alerts) expect(a.callPlacedAt).not.toBeNull();
    expect(await Activity.countDocuments({ type: "call_placed" })).toBe(3);
  });

  it("donor sees the blood bank phone after accepting, then the attendant phone once set", async () => {
    const res = await request(createApp()).post("/api/requests").send(body());
    const reqId = res.body.id as string;
    const alertId = res.body.alerts[0].id as string;

    const beforeAccept = await request(createApp()).get(`/api/alerts/${alertId}`);
    expect(beforeAccept.body.attendantPhone).toBeNull();

    await request(createApp()).post(`/api/alerts/${alertId}/respond`).send({ response: "yes" });
    const afterAccept = await request(createApp()).get(`/api/alerts/${alertId}`);
    expect(afterAccept.body.attendantPhone).toBe("+910000000001");

    await request(createApp())
      .post(`/api/requests/${reqId}/attendant-phone`)
      .send({ attendantPhone: "+919800000210" });
    const afterPhone = await request(createApp()).get(`/api/alerts/${alertId}`);
    expect(afterPhone.body.attendantPhone).toBe("+919800000210");
  });

  it("fulfils the request when enough donors accept and cancels the rest", async () => {
    const res = await request(createApp()).post("/api/requests").send(body());
    const reqId = res.body.id as string;
    const [a1, a2, a3] = res.body.alerts as Array<{ id: string }>;

    await request(createApp()).post(`/api/alerts/${a1!.id}/respond`).send({ response: "yes" });
    const mid = await request(createApp()).get(`/api/requests/${reqId}`);
    expect(mid.body.confirmedCount).toBe(1);
    expect(mid.body.status).toBe("alerting");

    await request(createApp()).post(`/api/alerts/${a2!.id}/respond`).send({ response: "yes" });
    const done = await request(createApp()).get(`/api/requests/${reqId}`);
    expect(done.body.status).toBe("fulfilled");
    const third = done.body.alerts.find((a: { id: string }) => a.id === a3!.id);
    expect(third.status).toBe("cancelled");
  });

  it("responding to a cancelled alert 409s", async () => {
    const res = await request(createApp()).post("/api/requests").send(body());
    const [a1, a2, a3] = res.body.alerts as Array<{ id: string }>;
    await request(createApp()).post(`/api/alerts/${a1!.id}/respond`).send({ response: "yes" });
    await request(createApp()).post(`/api/alerts/${a2!.id}/respond`).send({ response: "yes" });
    const late = await request(createApp()).post(`/api/alerts/${a3!.id}/respond`).send({ response: "yes" });
    expect(late.status).toBe(409);
    expect(late.body.error.code).toBe("INVALID_STATE");
  });

  it("a donor already helping another request cannot accept a second one", async () => {
    const res = await request(createApp()).post("/api/requests").send(body());
    const reqId = res.body.id as string;
    const alertId = res.body.alerts[0].id as string;
    const alert = await Alert.findById(alertId);
    await Donor.updateOne({ _id: alert!.donorId }, { $set: { activeRequestId: new Types.ObjectId() } });

    const r = await request(createApp()).post(`/api/alerts/${alertId}/respond`).send({ response: "yes" });
    expect(r.status).toBe(409);
    expect(r.body.error.code).toBe("INVALID_STATE");
    const after = await request(createApp()).get(`/api/requests/${reqId}`);
    expect(after.body.confirmedCount).toBe(0);
  });

  it("declining puts the donor in a 24 h cooldown", async () => {
    const res = await request(createApp())
      .post("/api/requests")
      .send(body({ bloodGroup: "B+", units: 1, slipId: "5555" }));
    expect(res.body.alerts).toHaveLength(2);
    const amitAlert = res.body.alerts[0] as { id: string };
    const before = Date.now();
    const declined = await request(createApp())
      .post(`/api/alerts/${amitAlert.id}/respond`)
      .send({ response: "no" });
    expect(declined.status).toBe(200);
    expect(declined.body.status).toBe("declined");

    const amit = await Donor.findOne({ name: "Amit Yadav" });
    const until = amit!.declinedUntil!.getTime();
    expect(until - before).toBeGreaterThan(23 * 60 * 60 * 1000);
    expect(until - before).toBeLessThan(25 * 60 * 60 * 1000);
  });

  it("logs no_donors when nobody matches (AB-)", async () => {
    const res = await request(createApp())
      .post("/api/requests")
      .send(body({ bloodGroup: "AB-", units: 1, slipId: "9999" }));
    expect(res.status).toBe(201);
    expect(res.body.alerts).toHaveLength(0);
    expect(await Activity.countDocuments({ type: "no_donors" })).toBe(1);
  });
});
