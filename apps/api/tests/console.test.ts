import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { config } from "../src/config";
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

async function createAndAcceptTwo() {
  const app = createApp();
  const res = await request(app).post("/api/requests").send(body());
  const reqId = res.body.id as string;
  const alerts = res.body.alerts as Array<{ id: string }>;
  await request(app).post(`/api/alerts/${alerts[0]!.id}/respond`).send({ response: "yes" });
  await request(app).post(`/api/alerts/${alerts[1]!.id}/respond`).send({ response: "yes" });
  return { app, reqId, alerts };
}

describe("console endpoints (B09)", () => {
  beforeAll(startTestDb);
  afterAll(async () => {
    config.autoVerify = true;
    config.callFallbackSeconds = 45;
    await stopTestDb();
  });
  beforeEach(async () => {
    await resetAndSeed();
    config.autoVerify = true;
    config.callFallbackSeconds = 3600;
  });

  it("progress arrived → donated on all accepted donors completes the request", async () => {
    const { app, reqId, alerts } = await createAndAcceptTwo();
    const fulfilled = await request(app).get(`/api/requests/${reqId}`);
    expect(fulfilled.body.status).toBe("fulfilled");

    const arrived = await request(app)
      .post(`/api/alerts/${alerts[0]!.id}/progress`)
      .send({ progress: "arrived" });
    expect(arrived.status).toBe(200);

    await request(app).post(`/api/alerts/${alerts[0]!.id}/progress`).send({ progress: "donated" });
    const last = await request(app)
      .post(`/api/alerts/${alerts[1]!.id}/progress`)
      .send({ progress: "donated" });
    expect(last.body.status).toBe("completed");
    expect(last.body.closedAt).not.toBeNull();

    const rahul = await Donor.findOne({ name: "Rahul Verma" });
    const priya = await Donor.findOne({ name: "Priya Patil" });
    expect(rahul!.activeRequestId).toBeNull();
    expect(priya!.activeRequestId).toBeNull();
  });

  it("progress on a cancelled alert 409s", async () => {
    const { app, alerts } = await createAndAcceptTwo();
    const res = await request(app)
      .post(`/api/alerts/${alerts[2]!.id}/progress`)
      .send({ progress: "arrived" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("INVALID_STATE");
  });

  it("cancelling an alerting request cancels its sent alerts", async () => {
    const app = createApp();
    const res = await request(app).post("/api/requests").send(body());
    const reqId = res.body.id as string;
    expect(res.body.alerts).toHaveLength(3);

    const cancelled = await request(app).post(`/api/requests/${reqId}/cancel`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe("cancelled");
    for (const a of cancelled.body.alerts) expect(a.status).toBe("cancelled");
  });

  it("closing a fulfilled request completes it", async () => {
    const { app, reqId } = await createAndAcceptTwo();
    const closed = await request(app).post(`/api/requests/${reqId}/close`);
    expect(closed.status).toBe(200);
    expect(closed.body.status).toBe("completed");
  });

  it("stats count units collected today and donors on the way", async () => {
    const { app, alerts } = await createAndAcceptTwo();
    await request(app).post(`/api/alerts/${alerts[0]!.id}/progress`).send({ progress: "donated" });
    await request(app).post(`/api/alerts/${alerts[1]!.id}/progress`).send({ progress: "donated" });

    const stats = await request(app).get("/api/hospitals/my-hospital/stats");
    expect(stats.status).toBe(200);
    expect(stats.body.unitsCollectedToday).toBe(2);
    expect(stats.body.donorsOnTheWay).toBe(0);
  });

  it("activity list is newest first, carries requestCode, and honours limit", async () => {
    const { app, reqId } = await createAndAcceptTwo();
    const res = await request(app).get("/api/activity").query({ hospitalSlug: "my-hospital" });
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(3);
    const times = res.body.map((a: { createdAt: string }) => a.createdAt) as string[];
    expect([...times].sort().reverse()).toEqual(times);
    const forRequest = res.body.filter((a: { requestId: string }) => a.requestId === reqId);
    expect(forRequest.length).toBeGreaterThan(0);
    expect(forRequest[0].requestCode).toMatch(/^BR-\d{4}$/);

    const limited = await request(app)
      .get("/api/activity")
      .query({ hospitalSlug: "my-hospital", limit: 1 });
    expect(limited.body).toHaveLength(1);
  });
});
