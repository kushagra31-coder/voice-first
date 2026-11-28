import { config } from "../config";

/** Drop all collections and insert the demo seed. Implemented in B02. */
export async function resetAndSeed(_now: Date = new Date()): Promise<void> {
  // TODO(B02)
}

/** Called on boot. Seeds only when enabled and the DB is empty. Implemented in B02. */
export async function seedIfEmpty(): Promise<void> {
  if (!config.seedOnStart) return;
  // TODO(B02): if Hospital.countDocuments() === 0 → resetAndSeed()
}
