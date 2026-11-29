import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { resetAndSeed } from "../src/seed/run";
import { isEligible } from "../src/services/eligibility";
import { startTestDb, stopTestDb } from "./helpers/db";

const DAY = 24 * 60 * 60 * 1000;

describe("donors routes (B04)", () => {
  beforeAll(startTestDb);
  afterAll(stopTestDb);
  beforeEach(async () => {
    await resetAndSeed();
  });

  it("GET /api/donors lists 15 donors and never leaks a full phone number", async () => {
    const res = await request(createApp()).get("/api/donors");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(15);
    for (const d of res.body) {
      expect(d).not.toHaveProperty("phone");
      expect(d.phoneMasked).toBeDefined();
    }
  });

  it("GET /api/donors?bloodGroup=O-&hospitalSlug=my-hospital sorts by distance with eligibility", async () => {
    const res = await request(createApp())
      .get("/api/donors")
      .query({ bloodGroup: "O-", hospitalSlug: "my-hospital" });
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(5);
    expect(res.body[0].name).toBe("Rahul Verma");
    const neha = res.body.find((d: { name: string }) => d.name === "Neha Joshi");
    expect(neha.eligible).toBe(false);
    expect(neha.eligibleOn).not.toBeNull();
  });

  it("POST /api/donors joins a new donor", async () => {
    const res = await request(createApp())
      .post("/api/donors")
      .send({
        name: "Test Donor",
        phone: "+919000000099",
        bloodGroup: "B+",
        lastDonated: "gt6m",
        location: { lat: 22.72, lng: 75.88 },
        language: "hi",
      });
    expect(res.status).toBe(201);
    expect(res.body.donor.joinedVia).toBe("join");
    expect(res.body.donor.eligible).toBe(true);
  });

  it("POST /api/donors rejects a duplicate phone", async () => {
    const body = {
      name: "Dup Donor",
      phone: "+919000000001", // Rahul Verma's seed phone
      bloodGroup: "O-",
      lastDonated: "never",
      location: { lat: 22.72, lng: 75.88 },
      language: "hi",
    };
    const res = await request(createApp()).post("/api/donors").send(body);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("DUPLICATE_DONOR");
  });

  it("POST /api/donors rejects an invalid blood group", async () => {
    const res = await request(createApp())
      .post("/api/donors")
      .send({
        name: "Bad Group",
        phone: "+919000000098",
        bloodGroup: "Z",
        lastDonated: "never",
        location: { lat: 22.72, lng: 75.88 },
        language: "hi",
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("isEligible (B04)", () => {
  const now = new Date("2026-11-29T00:00:00.000Z");
  it("never donated → eligible", () => {
    expect(isEligible(null, now)).toBe(true);
  });
  it("89 days ago → not eligible", () => {
    expect(isEligible(new Date(now.getTime() - 89 * DAY), now)).toBe(false);
  });
  it("90 days ago → eligible", () => {
    expect(isEligible(new Date(now.getTime() - 90 * DAY), now)).toBe(true);
  });
});
