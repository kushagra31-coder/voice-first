/** "+919000000001" → "+91 90•••••001". Unknown formats keep only the last 3 digits. */
export function maskPhone(phone: string): string {
  const m = /^\+91(\d{10})$/.exec(phone);
  if (!m) return `•••${phone.replace(/\D/g, "").slice(-3)}`;
  const d = m[1]!;
  return `+91 ${d.slice(0, 2)}•••••${d.slice(-3)}`;
}

/** Rough ETA in minutes for a donor `distanceKm` away (city traffic). */
export function etaMinutes(distanceKm: number): number {
  return Math.round(distanceKm * 4 + 5);
}
