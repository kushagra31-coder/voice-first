import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { config } from "../src/config";
import { Alert } from "../src/models/Alert";
import { resetAndSeed } from "../src/seed/run";
import { startTestDb, stopTestDb } from "./helpers/db";

const BODY = {
  hospitalSlug: "my-hospital",
  bloodGroup: "O-",
  units: 2,
  component: "whole_blood",
  slipId: "4821",
  transcript: "MY Hospital mein 2 unit O negative chahiye",
  language: "hi",
  attendantPhone: null,
  location: null,
  demoMode: true,
};

describe("backend polish: demoMode guard & atomic verify", () => {
  beforeAll(startTestDb);
  afterAll(async () => {
    config.demoMode = true;
    config.autoVerify = true;
    config.callFallbackSeconds = 45;
    await stopTestDb();
  });
  beforeEach(async () => {
    config.demoMode = true;
    config.autoVerify = false;
    config.callFallbackSeconds = 3600;
    await resetAndSeed();
  });

  it("reflects demoMode=false in /api/config and blocks /api/demo/reset", async () => {
    config.demoMode = false;
    const app = createApp();

    const cfg = await request(app).get("/api/config");
    expect(cfg.status).toBe(200);
    expect(cfg.body.demoMode).toBe(false);

    const reset = await request(app).post("/api/demo/reset");
    expect(reset.status).toBe(403);
    expect(reset.body.error.code).toBe("INVALID_STATE");
  });

  it("prevents double-dispatch when two verify calls arrive concurrently", async () => {
    const app = createApp();
    const created = await request(app).post("/api/requests").send(BODY);
    expect(created.status).toBe(201);
    const id = created.body.id as string;

    const [r1, r2] = await Promise.all([
      request(app).post(`/api/requests/${id}/verify`),
      request(app).post(`/api/requests/${id}/verify`),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const alerts = await Alert.find({ requestId: id });
    expect(alerts.length).toBe(3); // one batch of alerts, never duplicated
  });
});
