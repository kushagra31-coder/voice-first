import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { distanceM, fromPoint } from "../src/lib/geo";
import { Donor } from "../src/models/Donor";
import { Hospital } from "../src/models/Hospital";
import { resetAndSeed } from "../src/seed/run";
import { startTestDb, stopTestDb } from "./helpers/db";

const NOW = new Date("2026-11-29T10:00:00.000Z");

describe("seed data (B02)", () => {
  beforeAll(startTestDb);
  afterAll(stopTestDb);
  beforeEach(async () => {
    await resetAndSeed(NOW);
  });

  it("seeds 5 hospitals and 15 donors", async () => {
    expect(await Hospital.countDocuments()).toBe(5);
    expect(await Donor.countDocuments()).toBe(15);
  });

  it("places Sneha Jain beyond 5 km and Rahul Verma within 1.5 km of MY Hospital", async () => {
    const my = await Hospital.findOne({ slug: "my-hospital" });
    const sneha = await Donor.findOne({ name: "Sneha Jain" });
    const rahul = await Donor.findOne({ name: "Rahul Verma" });
    const center = fromPoint(my!.location);
    expect(distanceM(center, fromPoint(sneha!.location))).toBeGreaterThan(5000);
    expect(distanceM(center, fromPoint(rahul!.location))).toBeLessThan(1500);
  });

  it("Rohit Gupta has never donated", async () => {
    const rohit = await Donor.findOne({ name: "Rohit Gupta" });
    expect(rohit!.lastDonatedAt).toBeNull();
  });

  it("re-running the seed does not duplicate donors", async () => {
    await resetAndSeed(NOW);
    expect(await Donor.countDocuments()).toBe(15);
    expect(await Hospital.countDocuments()).toBe(5);
  });
});
