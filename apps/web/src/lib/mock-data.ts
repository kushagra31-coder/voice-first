import type { BloodGroup, Language, LatLng } from "@app/shared";

export type BackupContactSeed = {
  name: string;
  phone: string;
  bloodGroup: BloodGroup;
};

export type HospitalSeed = {
  slug: string;
  name: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  bloodBankPhone: string;
  backupContacts: BackupContactSeed[];
};

export type DonorSeed = {
  name: string;
  phone: string;
  bloodGroup: BloodGroup;
  northKm: number;
  eastKm: number;
  distanceKm: number;
  lastDonatedDaysAgo: number | null;
  language: Language;
};

export const MY_HOSPITAL_CENTER: LatLng = { lat: 22.7146, lng: 75.8813 };

export const HOSPITAL_SEEDS: readonly HospitalSeed[] = [
  {
    slug: "my-hospital",
    name: "MY Hospital",
    city: "Indore",
    address: "M.G. Road, Indore",
    lat: 22.7146,
    lng: 75.8813,
    bloodBankPhone: "+910000000001",
    backupContacts: [
      { name: "Arjun (NSS, Holkar Science College)", phone: "+910000000101", bloodGroup: "O-" },
      { name: "Meera (Indore Blood Donors Club)", phone: "+910000000102", bloodGroup: "O-" },
      { name: "Sahil (Red Cross volunteer)", phone: "+910000000103", bloodGroup: "B+" },
    ],
  },
  {
    slug: "bombay-hospital",
    name: "Bombay Hospital",
    city: "Indore",
    address: "Ring Road, Scheme No. 94, Indore",
    lat: 22.7533,
    lng: 75.9049,
    bloodBankPhone: "+910000000002",
    backupContacts: [],
  },
  {
    slug: "chl-hospital",
    name: "CHL Hospital",
    city: "Indore",
    address: "A.B. Road, LIG Square, Indore",
    lat: 22.7368,
    lng: 75.8905,
    bloodBankPhone: "+910000000003",
    backupContacts: [],
  },
  {
    slug: "choithram-hospital",
    name: "Choithram Hospital",
    city: "Indore",
    address: "Manik Bagh Road, Indore",
    lat: 22.6930,
    lng: 75.8452,
    bloodBankPhone: "+910000000004",
    backupContacts: [],
  },
  {
    slug: "aurobindo-hospital",
    name: "Sri Aurobindo Hospital",
    city: "Indore",
    address: "Indore-Ujjain Highway, Indore",
    lat: 22.7946,
    lng: 75.8420,
    bloodBankPhone: "+910000000005",
    backupContacts: [],
  },
];

export const DONOR_SEEDS: readonly DonorSeed[] = [
  { name: "Rahul Verma", phone: "+919000000001", bloodGroup: "O-", northKm: 0.8, eastKm: 0.9, distanceKm: 1.2, lastDonatedDaysAgo: 200, language: "hi" },
  { name: "Priya Patil", phone: "+919000000002", bloodGroup: "O-", northKm: -2.0, eastKm: 1.9, distanceKm: 2.8, lastDonatedDaysAgo: 120, language: "mr" },
  { name: "Imran Sheikh", phone: "+919000000003", bloodGroup: "O-", northKm: 3.0, eastKm: -2.5, distanceKm: 3.9, lastDonatedDaysAgo: 95, language: "hi" },
  { name: "Neha Joshi", phone: "+919000000004", bloodGroup: "O-", northKm: 1.0, eastKm: 1.1, distanceKm: 1.5, lastDonatedDaysAgo: 40, language: "hi" },
  { name: "Sneha Jain", phone: "+919000000005", bloodGroup: "O-", northKm: 6.0, eastKm: 6.0, distanceKm: 8.5, lastDonatedDaysAgo: 300, language: "gu" },
  { name: "Amit Yadav", phone: "+919000000006", bloodGroup: "B+", northKm: 0.5, eastKm: -0.5, distanceKm: 0.7, lastDonatedDaysAgo: 150, language: "hi" },
  { name: "Kavita Sharma", phone: "+919000000007", bloodGroup: "B+", northKm: -1.5, eastKm: -1.0, distanceKm: 1.8, lastDonatedDaysAgo: 30, language: "hi" },
  { name: "Rohit Gupta", phone: "+919000000008", bloodGroup: "B+", northKm: 2.0, eastKm: 2.0, distanceKm: 2.8, lastDonatedDaysAgo: null, language: "en" },
  { name: "Pooja Rathore", phone: "+919000000009", bloodGroup: "A+", northKm: -0.6, eastKm: 0.8, distanceKm: 1.0, lastDonatedDaysAgo: 100, language: "hi" },
  { name: "Sandeep Chauhan", phone: "+919000000010", bloodGroup: "A+", northKm: 4.0, eastKm: 0.5, distanceKm: 4.0, lastDonatedDaysAgo: 180, language: "hi" },
  { name: "Mohit Solanki", phone: "+919000000011", bloodGroup: "O+", northKm: 1.2, eastKm: -0.4, distanceKm: 1.3, lastDonatedDaysAgo: 365, language: "gu" },
  { name: "Anjali Desai", phone: "+919000000012", bloodGroup: "O+", northKm: -3.0, eastKm: -3.0, distanceKm: 4.2, lastDonatedDaysAgo: 92, language: "gu" },
  { name: "Farhan Qureshi", phone: "+919000000013", bloodGroup: "AB+", northKm: 0.3, eastKm: 1.5, distanceKm: 1.5, lastDonatedDaysAgo: null, language: "hi" },
  { name: "Ritu Malviya", phone: "+919000000014", bloodGroup: "A-", northKm: -2.2, eastKm: 0.4, distanceKm: 2.2, lastDonatedDaysAgo: 210, language: "mr" },
  { name: "Vivek Tiwari", phone: "+919000000015", bloodGroup: "B-", northKm: 2.5, eastKm: -1.0, distanceKm: 2.7, lastDonatedDaysAgo: 130, language: "en" },
];

export function offsetKm(center: LatLng, northKm: number, eastKm: number): LatLng {
  const latDelta = northKm / 111.32;
  const lngDelta = eastKm / (111.32 * Math.cos((center.lat * Math.PI) / 180));
  return {
    lat: center.lat + latDelta,
    lng: center.lng + lngDelta,
  };
}

export function distanceMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
