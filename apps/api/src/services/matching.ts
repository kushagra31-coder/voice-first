import type { BloodGroup, Funnel } from "@app/shared";
import { fromPoint, toPoint } from "../lib/geo";
import { Donor, type DonorDoc } from "../models/Donor";
import type { HospitalDoc } from "../models/Hospital";

export type { Funnel };
export type Match = { donor: DonorDoc; distanceM: number };

export const MATCH_RADIUS_M = 5000;

const DAY = 24 * 60 * 60 * 1000;

/**
 * Exact matching rule (CONTRACT §5): same blood group, within 5 km of the
 * hospital, last donation ≥ 90 days ago (or never), not busy on another
 * request, and not in a 24 h decline cooldown.
 */
export async function findEligibleDonors(
  hospital: HospitalDoc,
  bloodGroup: BloodGroup,
  now = new Date(),
): Promise<{ funnel: Funnel; matches: Match[] }> {
  const cutoff = new Date(now.getTime() - 90 * DAY);
  const hospitalLatLng = fromPoint(hospital.location);
  const near = toPoint(hospitalLatLng.lat, hospitalLatLng.lng);

  const eligibleFilter = {
    bloodGroup,
    activeRequestId: null,
    $and: [
      { $or: [{ lastDonatedAt: null }, { lastDonatedAt: { $lte: cutoff } }] },
      { $or: [{ declinedUntil: null }, { declinedUntil: { $lte: now } }] },
    ],
  };

  // 1. groupInCity — rule 1 only
  const groupInCity = await Donor.countDocuments({ bloodGroup });

  // 2. within5km — rules 1+2
  const [within] = await Donor.aggregate<{ n: number }>([
    {
      $geoNear: {
        near,
        distanceField: "distanceM",
        maxDistance: MATCH_RADIUS_M,
        spherical: true,
        query: { bloodGroup },
      },
    },
    { $count: "n" },
  ]);
  const within5km = within?.n ?? 0;

  // 3. eligible list — all 5 rules, nearest first ($geoNear sorts by distance)
  const rows = await Donor.aggregate<Record<string, unknown> & { distanceM: number }>([
    {
      $geoNear: {
        near,
        distanceField: "distanceM",
        maxDistance: MATCH_RADIUS_M,
        spherical: true,
        query: eligibleFilter,
      },
    },
  ]);
  const matches = rows.map((r) => ({ donor: Donor.hydrate(r), distanceM: r.distanceM }));

  return { funnel: { groupInCity, within5km, eligible: matches.length, alerted: 0 }, matches };
}
