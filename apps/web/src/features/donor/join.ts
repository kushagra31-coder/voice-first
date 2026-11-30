import {
  JoinDonorBodySchema,
  type BloodGroup,
  type JoinDonorBody,
  type Language,
  type LastDonated,
} from "@app/shared";

/** Demo-only location used when the page is opened with ?mock=1 and geolocation fails (Indore). */
export const MOCK_FALLBACK_LOCATION = { lat: 22.72, lng: 75.88 } as const;

export type JoinLocation = { lat: number; lng: number };

/** Raw form state as the user left it. Phone is whatever was typed (spaces, dashes, +91 allowed). */
export type JoinFormInput = {
  name: string;
  phone: string;
  bloodGroup: BloodGroup | null;
  lastDonated: LastDonated | null;
  language?: Language;
  location: JoinLocation | null;
};

export type JoinResult = { ok: true; body: JoinDonorBody } | { ok: false; error: string };

/** Indian mobile: 10 digits, first digit 6 to 9. Expects digits only. */
export function isIndianMobile(digits: string): boolean {
  return /^[6-9]\d{9}$/.test(digits);
}

function fail(error: string): JoinResult {
  return { ok: false, error };
}

/**
 * Turns the raw form into a request body for POST /api/donors.
 * Friendly checks run first (in form order); the shared zod schema is the final gate.
 */
export function buildJoinBody(form: JoinFormInput): JoinResult {
  const name = form.name.trim().replace(/\s+/g, " ");
  if (name.length < 2) return fail("Enter your name (at least 2 letters).");

  let digits = form.phone.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2); // pasted "+91 ..."
  if (digits.length !== 10) return fail("Mobile number must be 10 digits.");
  if (!/^[6-9]/.test(digits)) return fail("Indian mobile numbers start with 6, 7, 8 or 9.");
  if (!isIndianMobile(digits)) return fail("Enter a valid Indian mobile number.");

  if (form.bloodGroup === null) return fail("Choose your blood group.");
  if (form.lastDonated === null) return fail("Choose when you last donated.");
  if (form.location === null) return fail("Share your location to continue.");

  const parsed = JoinDonorBodySchema.safeParse({
    name,
    phone: `+91${digits}`,
    bloodGroup: form.bloodGroup,
    lastDonated: form.lastDonated,
    location: { lat: form.location.lat, lng: form.location.lng },
    language: form.language ?? "hi",
  });
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Check your details and try again.");
  }
  return { ok: true, body: parsed.data };
}
