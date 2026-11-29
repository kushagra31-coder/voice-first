import { Types } from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Donor } from "../src/models/Donor";
import { Hospital } from "../src/models/Hospital";
import { resetAndSeed } from "../src/seed/run";
import { findEligibleDonors } from "../src/services/matching";
import { startTestDb, stopTestDb } from "./helpers/db";

const NOW = new Date("2026-11-29T10:00:00.000Z");
const HOUR = 60 * 60 * 1000;

describe("donor matching (B05)", () => {
  beforeAll(startTestDb);
  afterAll(stopTestDb);
  beforeEach(async () => {
    await resetAndSeed(NOW);
  });

  async function myHospital() {
    const h = await Hospital.findOne({ slug: "my-hospital" });
    return h!;
  }

  it("O- at MY Hospital gives the demo funnel 5/4/3 and nearest-first matches", async () => {
    const { funnel, matches } = await findEligibleDonors(await myHospital(), "O-", NOW);
    expect(funnel).toEqual({ groupInCity: 5, within5km: 4, eligible: 3, alerted: 0 });
    expect(matches.map((m) => m.donor.name)).toEqual(["Rahul Verma", "Priya Patil", "Imran Sheikh"]);
  });

  it("a busy donor (activeRequestId set) drops out of the eligible list", async () => {
    const rahul = await Donor.findOne({ name: "Rahul Verma" });
    rahul!.activeRequestId = new Types.ObjectId();
    await rahul!.save();
    const { funnel, matches } = await findEligibleDonors(await myHospital(), "O-", NOW);
    expect(funnel.eligible).toBe(2);
    expect(matches.map((m) => m.donor.name)).not.toContain("Rahul Verma");
  });

  it("declinedUntil in the future excludes, in the past includes", async () => {
    const priya = await Donor.findOne({ name: "Priya Patil" });
    priya!.declinedUntil = new Date(NOW.getTime() + HOUR);
    await priya!.save();
    let result = await findEligibleDonors(await myHospital(), "O-", NOW);
    expect(result.matches.map((m) => m.donor.name)).not.toContain("Priya Patil");

    priya!.declinedUntil = new Date(NOW.getTime() - HOUR);
    await priya!.save();
    result = await findEligibleDonors(await myHospital(), "O-", NOW);
    expect(result.matches.map((m) => m.donor.name)).toContain("Priya Patil");
  });

  it("B+ gives 2 eligible (Kavita donated 30 days ago)", async () => {
    const { funnel, matches } = await findEligibleDonors(await myHospital(), "B+", NOW);
    expect(funnel.eligible).toBe(2);
    expect(matches.map((m) => m.donor.name)).toEqual(["Amit Yadav", "Rohit Gupta"]);
  });

  it("AB- has no donors at all", async () => {
    const { funnel, matches } = await findEligibleDonors(await myHospital(), "AB-", NOW);
    expect(funnel).toEqual({ groupInCity: 0, within5km: 0, eligible: 0, alerted: 0 });
    expect(matches).toEqual([]);
  });
});
