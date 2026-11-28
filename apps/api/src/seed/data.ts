import type { BloodGroup, Language } from "@app/shared";
import type { LatLng } from "../lib/geo";

// Filled in B02 (docs/tasks/backend/B02-seed.md). Keep these exported names and types.

export const MY_HOSPITAL_CENTER: LatLng = { lat: 22.7146, lng: 75.8813 };

export type HospitalSeed = {
  slug: string;
  name: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  bloodBankPhone: string;
  backupContacts: { name: string; phone: string; bloodGroup: BloodGroup }[];
};

export type DonorSeed = {
  name: string;
  phone: string;
  bloodGroup: BloodGroup;
  northKm: number;
  eastKm: number;
  lastDonatedDaysAgo: number | null;
  language: Language;
};

export const hospitalSeeds: HospitalSeed[] = [];
export const donorSeeds: DonorSeed[] = [];
