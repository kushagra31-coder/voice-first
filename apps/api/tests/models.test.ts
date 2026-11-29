import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { BloodGroup } from "@app/shared";
import { toPoint } from "../src/lib/geo";
import { BloodRequest } from "../src/models/BloodRequest";
import { Donor } from "../src/models/Donor";
import { Hospital } from "../src/models/Hospital";
import { startTestDb, stopTestDb } from "./helpers/db";

describe("mongoose models (B01)", () => {
  beforeAll(startTestDb);
  afterAll(stopTestDb);

  it("saves a hospital with valid fields", async () => {
    const h = await Hospital.create({
      slug: "test-hospital",
      name: "Test Hospital",
      city: "Indore",
      address: "Somewhere, Indore",
      location: toPoint(22.7, 75.88),
    });
    expect(h._id).toBeDefined();
    expect(h.slug).toBe("test-hospital");
  });

  it("rejects a donor with an invalid blood group", async () => {
    await expect(
      Donor.create({
        name: "Bad Group",
        phone: "+919999999991",
        bloodGroup: "X+" as BloodGroup,
        location: toPoint(22.7, 75.88),
      }),
    ).rejects.toThrow();
  });

  it("rejects a blood request with a too-short slipId", async () => {
    const h = await Hospital.findOne({ slug: "test-hospital" });
    await expect(
      BloodRequest.create({
        code: "BR-0001",
        hospitalId: h!._id,
        bloodGroup: "O-",
        units: 2,
        component: "whole_blood",
        slipId: "12",
        locationCheck: "manual",
      }),
    ).rejects.toThrow();
  });

  it("donor has a 2dsphere index on location", async () => {
    await Donor.syncIndexes();
    const indexes = await Donor.collection.indexes();
    const geo = indexes.find((i) => (i.key as Record<string, unknown>)?.location === "2dsphere");
    expect(geo).toBeDefined();
  });
});
