import { config } from "../config";
import { offsetKm, toPoint } from "../lib/geo";
import { Activity } from "../models/Activity";
import { Alert } from "../models/Alert";
import { BloodRequest } from "../models/BloodRequest";
import { Donor } from "../models/Donor";
import { Hospital } from "../models/Hospital";
import { MY_HOSPITAL_CENTER, donorSeeds, hospitalSeeds } from "./data";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Drop all collections and insert the demo seed. */
export async function resetAndSeed(now: Date = new Date()): Promise<void> {
  await Activity.deleteMany({});
  await Alert.deleteMany({});
  await BloodRequest.deleteMany({});
  await Donor.deleteMany({});
  await Hospital.deleteMany({});

  await Hospital.insertMany(
    hospitalSeeds.map((s) => ({
      slug: s.slug,
      name: s.name,
      city: s.city,
      address: s.address,
      location: toPoint(s.lat, s.lng),
      bloodBankPhone: s.bloodBankPhone,
      backupContacts: s.backupContacts,
    })),
  );

  await Donor.insertMany(
    donorSeeds.map((s) => {
      const { lat, lng } = offsetKm(MY_HOSPITAL_CENTER, s.northKm, s.eastKm);
      return {
        name: s.name,
        phone: s.phone,
        bloodGroup: s.bloodGroup,
        location: toPoint(lat, lng),
        lastDonatedAt:
          s.lastDonatedDaysAgo === null ? null : new Date(now.getTime() - s.lastDonatedDaysAgo * DAY_MS),
        language: s.language,
        declinedUntil: null,
        activeRequestId: null,
        joinedVia: "seed" as const,
      };
    }),
  );

  await Promise.all([
    Hospital.syncIndexes(),
    Donor.syncIndexes(),
    BloodRequest.syncIndexes(),
    Alert.syncIndexes(),
    Activity.syncIndexes(),
  ]);
}

/** Called on boot. Seeds only when enabled and the DB is empty. */
export async function seedIfEmpty(): Promise<void> {
  if (!config.seedOnStart) return;
  if ((await Hospital.countDocuments()) === 0) {
    await resetAndSeed();
  }
}
