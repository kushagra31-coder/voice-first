import { maskPhone } from "@app/shared";
import { normalizeIndianPhone } from "./viewModel";

/**
 * Donor details unlock: the attendant verifies their own mobile with an OTP before
 * donor names and numbers are shown. Pure state, no timers (see useOtpAutofill.ts).
 *
 * Steps: locked -> phone -> otp -> verified (Cancel goes back to locked).
 * Prototype: the OTP is simulated; the demo code is always DEMO_OTP.
 */

export const DEMO_OTP = "4821";
export const OTP_LENGTH = 4;
export const PHONE_DIGITS = 10;

export type UnlockStep = "locked" | "phone" | "otp" | "verified";

export type UnlockState = {
  step: UnlockStep;
  /** the 10 digits as typed (no +91) */
  digits: string;
  /** normalized +91XXXXXXXXXX once submitted */
  phone: string | null;
  /** the OTP entered so far (0..4 digits) */
  otp: string;
  /** a full wrong code was entered and cleared */
  otpError: boolean;
  /** the user typed in the OTP field, so the simulated auto-read must stop */
  manualOtp: boolean;
};

export type UnlockAction =
  | { type: "OPEN_PHONE"; prefill?: string | null }
  | { type: "SET_DIGITS"; value: string }
  | { type: "SUBMIT_PHONE" }
  | { type: "CANCEL" }
  | { type: "SET_OTP"; value: string; by: "auto" | "user" }
  | { type: "VERIFY" }
  | { type: "RESET" };

export const INITIAL_UNLOCK_STATE: UnlockState = {
  step: "locked",
  digits: "",
  phone: null,
  otp: "",
  otpError: false,
  manualOtp: false,
};

/** Keeps only the 10 mobile digits; a pasted "+91 98765 43210" loses its country code. */
export function sanitizePhoneDigits(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.length > PHONE_DIGITS && digits.startsWith("91")) {
    digits = digits.slice(2);
  }
  return digits.slice(0, PHONE_DIGITS);
}

/** The last 10 digits of a stored phone (+91XXXXXXXXXX), or "" when there is none. */
export function digitsFromPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  return phone.replace(/\D/g, "").slice(-PHONE_DIGITS);
}

export function canSubmitPhone(digits: string): boolean {
  return normalizeIndianPhone(digits) !== null;
}

export function isValidOtp(code: string): boolean {
  return code === DEMO_OTP;
}

/** Digits of a code shown so far: digitsAt("4821", 2) -> "48". */
export function digitsAt(code: string, count: number): string {
  return code.slice(0, Math.max(0, Math.min(count, code.length)));
}

/** "+91 98•••••210": where the OTP was "sent", masked. */
export function maskPhoneForDisplay(phone: string): string {
  return maskPhone(phone);
}

export function isUnlocked(state: UnlockState): boolean {
  return state.step === "verified";
}

/** Centre dock pill label while the details are locked. */
export function unlockPillLabel(step: UnlockStep): string {
  if (step === "locked") return "Get details";
  if (step === "phone") return "Send OTP";
  if (step === "otp") return "Verifying…";
  return "New request";
}

export function detailsUnlockReducer(state: UnlockState, action: UnlockAction): UnlockState {
  switch (action.type) {
    case "OPEN_PHONE": {
      if (state.step !== "locked") return state;
      return {
        ...state,
        step: "phone",
        digits: state.digits || digitsFromPhone(action.prefill ?? null),
      };
    }
    case "SET_DIGITS": {
      if (state.step !== "phone") return state;
      return { ...state, digits: sanitizePhoneDigits(action.value) };
    }
    case "SUBMIT_PHONE": {
      if (state.step !== "phone") return state;
      const phone = normalizeIndianPhone(state.digits);
      if (phone === null) return state;
      return { ...state, step: "otp", phone, otp: "", otpError: false, manualOtp: false };
    }
    case "CANCEL": {
      if (state.step !== "phone" && state.step !== "otp") return state;
      return { ...state, step: "locked", otp: "", otpError: false, manualOtp: false };
    }
    case "SET_OTP": {
      if (state.step !== "otp") return state;
      const manualOtp = state.manualOtp || action.by === "user";
      const digits = action.value.replace(/\D/g, "").slice(0, OTP_LENGTH);
      // a full code that does not match is cleared so the attendant can re-enter it
      if (digits.length === OTP_LENGTH && !isValidOtp(digits)) {
        return { ...state, otp: "", otpError: true, manualOtp };
      }
      return { ...state, otp: digits, otpError: false, manualOtp };
    }
    case "VERIFY": {
      if (state.step !== "otp" || !isValidOtp(state.otp)) return state;
      return { ...state, step: "verified" };
    }
    case "RESET":
      return INITIAL_UNLOCK_STATE;
    default:
      return state;
  }
}
