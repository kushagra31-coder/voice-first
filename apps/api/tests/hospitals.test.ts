import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { resetAndSeed } from "../src/seed/run";
import { startTestDb, stopTestDb } from "./helpers/db";

describe("hospitals routes (B03)", () => {
  beforeAll(startTestDb);
  afterAll(stopTestDb);
  beforeEach(async () => {
    await resetAndSeed();
  });

  it("GET /api/hospitals returns 5 DTOs without _id", async () => {
    const res = await request(createApp()).get("/api/hospitals");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(5);
    for (const h of res.body) {
      expect(h.id).toBeDefined();
      expect(h.slug).toBeDefined();
      expect(h.location.lat).toBeDefined();
      expect(h.mapsUrl).toBeDefined();
      expect(h).not.toHaveProperty("_id");
    }
  });

  it("GET /api/hospitals/nearest finds MY Hospital at its own coordinates", async () => {
    const res = await request(createApp()).get("/api/hospitals/nearest?lat=22.7146&lng=75.8813");
    expect(res.status).toBe(200);
    expect(res.body.hospital.slug).toBe("my-hospital");
    expect(res.body.distanceM).toBeLessThan(50);
  });

  it("GET /api/hospitals/nearest returns nulls when nothing is within 500 m", async () => {
    const res = await request(createApp()).get("/api/hospitals/nearest?lat=23.5&lng=77.0");
    expect(res.status).toBe(200);
    expect(res.body.hospital).toBeNull();
    expect(res.body.distanceM).toBeNull();
  });

  it("GET /api/hospitals/nearest rejects non-numeric coordinates", async () => {
    const res = await request(createApp()).get("/api/hospitals/nearest?lat=abc&lng=1");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("GET /api/hospitals/:slug 404s for an unknown slug", async () => {
    const res = await request(createApp()).get("/api/hospitals/nope");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});
