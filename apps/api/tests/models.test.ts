import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { toPoint } from "../src/lib/geo";
import { BloodRequest, Donor, Hospital } from "../src/models";
import { clearTestDb, startTestDb, stopTestDb } from "./helpers/db";

describe("Mongoose models & indexes", () => {
  beforeAll(startTestDb);
  afterAll(stopTestDb);
  beforeEach(clearTestDb);

  it("saves a Hospital with valid fields", async () => {
    const hospital = await Hospital.create({
      slug: "my-hospital",
      name: "MY Hospital",
      city: "Indore",
      address: "M.G. Road, Indore",
      location: toPoint(22.7146, 75.8813),
      bloodBankPhone: "+910000000001",
      backupContacts: [{ name: "Arjun", phone: "+910000000101", bloodGroup: "O-" }],
    });

    expect(hospital._id).toBeDefined();
    expect(hospital.slug).toBe("my-hospital");
    expect(hospital.location.coordinates).toEqual([75.8813, 22.7146]);
    expect(hospital.createdAt).toBeInstanceOf(Date);
  });

  it("rejects a Donor with an invalid bloodGroup", async () => {
    await expect(
      Donor.create({
        name: "Test Donor",
        phone: "+919000000099",
        bloodGroup: "X+",
        location: toPoint(22.72, 75.88),
      }),
    ).rejects.toThrow();
  });

  it("rejects a BloodRequest with an invalid slipId", async () => {
    const hospital = await Hospital.create({
      slug: "my-hospital",
      name: "MY Hospital",
      city: "Indore",
      address: "M.G. Road, Indore",
      location: toPoint(22.7146, 75.8813),
    });

    await expect(
      BloodRequest.create({
        code: "BR-1234",
        hospitalId: hospital._id,
        bloodGroup: "O-",
        units: 2,
        component: "whole_blood",
        slipId: "12",
        locationCheck: "demo_bypass",
      }),
    ).rejects.toThrow();
  });

  it("creates a 2dsphere index on Donor.location", async () => {
    await Donor.syncIndexes();
    const indexes = await Donor.collection.indexes();
    const hasGeoIndex = indexes.some(
      (idx) => idx.key && idx.key.location === "2dsphere",
    );
    expect(hasGeoIndex).toBe(true);
  });
});
