import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { config } from "../src/config";
import { Activity } from "../src/models/Activity";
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

describe("requests endpoints (B06)", () => {
  beforeAll(startTestDb);
  afterAll(async () => {
    config.autoVerify = true;
    config.callFallbackSeconds = 45;
    await stopTestDb();
  });
  beforeEach(async () => {
    await resetAndSeed();
    config.autoVerify = false;
    config.callFallbackSeconds = 3600; // keep fallback timers out of these tests
  });

  it("creates a pending request when autoVerify is off", async () => {
    const res = await request(createApp()).post("/api/requests").send(BODY);
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("pending_verification");
    expect(res.body.code).toMatch(/^BR-\d{4}$/);
    expect(res.body.locationCheck).toBe("demo_bypass");
  });

  it("rejects a duplicate slip while the first request is open", async () => {
    await request(createApp()).post("/api/requests").send(BODY);
    const res = await request(createApp()).post("/api/requests").send(BODY);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("DUPLICATE_REQUEST");
  });

  it("rejects a far-away location when demoMode is off", async () => {
    const res = await request(createApp())
      .post("/api/requests")
      .send({ ...BODY, slipId: "7777", demoMode: false, location: { lat: 22.8, lng: 75.95 } });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("LOCATION_MISMATCH");
  });

  it("marks locationCheck manual when GPS is missing and demoMode is off", async () => {
    const res = await request(createApp())
      .post("/api/requests")
      .send({ ...BODY, slipId: "7778", demoMode: false, location: null });
    expect(res.status).toBe(201);
    expect(res.body.locationCheck).toBe("manual");
  });

  it("verify moves the request to alerting, and a second verify 409s", async () => {
    const created = await request(createApp()).post("/api/requests").send(BODY);
    const id = created.body.id as string;
    const verified = await request(createApp()).post(`/api/requests/${id}/verify`);
    expect(verified.status).toBe(200);
    expect(verified.body.status).toBe("alerting");
    expect(verified.body.verification).toBe("verified");

    const again = await request(createApp()).post(`/api/requests/${id}/verify`);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe("INVALID_STATE");
  });

  it("reject frees the slip for a new request", async () => {
    const created = await request(createApp()).post("/api/requests").send(BODY);
    const id = created.body.id as string;
    const rejected = await request(createApp()).post(`/api/requests/${id}/reject`);
    expect(rejected.status).toBe(200);
    expect(rejected.body.status).toBe("rejected");

    const recreated = await request(createApp()).post("/api/requests").send(BODY);
    expect(recreated.status).toBe(201);
  });

  it("with autoVerify on, the 201 response is already alerting", async () => {
    config.autoVerify = true;
    const res = await request(createApp()).post("/api/requests").send(BODY);
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("alerting");
  });

  it("logs a request_created activity", async () => {
    await request(createApp()).post("/api/requests").send(BODY);
    expect(await Activity.countDocuments({ type: "request_created" })).toBeGreaterThanOrEqual(1);
  });
});
