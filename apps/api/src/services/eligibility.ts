export const DONATION_GAP_DAYS = 90;
const DAY = 24 * 60 * 60 * 1000;

export function isEligible(lastDonatedAt: Date | null, now = new Date()): boolean {
  return lastDonatedAt === null || now.getTime() - lastDonatedAt.getTime() >= DONATION_GAP_DAYS * DAY;
}

export function eligibleOn(lastDonatedAt: Date | null, now = new Date()): Date | null {
  if (isEligible(lastDonatedAt, now)) return null;
  return new Date(lastDonatedAt!.getTime() + DONATION_GAP_DAYS * DAY);
}

export function lastDonatedToDate(v: "never" | "lt3m" | "3to6m" | "gt6m", now = new Date()): Date | null {
  const days = { never: null, lt3m: 45, "3to6m": 135, gt6m: 200 }[v];
  return days === null ? null : new Date(now.getTime() - days * DAY);
}
