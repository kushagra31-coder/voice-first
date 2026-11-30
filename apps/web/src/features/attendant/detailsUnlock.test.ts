import { describe, expect, it } from "vitest";
import {
  DEMO_OTP,
  INITIAL_UNLOCK_STATE,
  canSubmitPhone,
  detailsUnlockReducer,
  digitsAt,
  digitsFromPhone,
  isValidOtp,
  maskPhoneForDisplay,
  sanitizePhoneDigits,
  unlockPillLabel,
  type UnlockState,
} from "./detailsUnlock";

function run(state: UnlockState, ...actions: Parameters<typeof detailsUnlockReducer>[1][]) {
  return actions.reduce(detailsUnlockReducer, state);
}

describe("detailsUnlock reducer", () => {
  it("starts locked", () => {
    expect(INITIAL_UNLOCK_STATE.step).toBe("locked");
  });

  it("walks locked -> phone -> otp -> verified", () => {
    const s = run(
      INITIAL_UNLOCK_STATE,
      { type: "OPEN_PHONE" },
      { type: "SET_DIGITS", value: "9876543210" },
      { type: "SUBMIT_PHONE" },
      { type: "SET_OTP", value: DEMO_OTP, by: "auto" },
      { type: "VERIFY" },
    );
    expect(s.step).toBe("verified");
    expect(s.phone).toBe("+919876543210");
  });

  it("prefills digits from a stored phone on open", () => {
    const s = detailsUnlockReducer(INITIAL_UNLOCK_STATE, {
      type: "OPEN_PHONE",
      prefill: "+919000000001",
    });
    expect(s.step).toBe("phone");
    expect(s.digits).toBe("9000000001");
  });

  it("keeps typed digits over the prefill", () => {
    const s = run(
      INITIAL_UNLOCK_STATE,
      { type: "OPEN_PHONE", prefill: "+919000000001" },
      { type: "SET_DIGITS", value: "9811122233" },
      { type: "CANCEL" },
      { type: "OPEN_PHONE", prefill: "+919000000001" },
    );
    expect(s.digits).toBe("9811122233");
  });

  it("does not submit an invalid number and stays on the phone step", () => {
    const s = run(
      INITIAL_UNLOCK_STATE,
      { type: "OPEN_PHONE" },
      { type: "SET_DIGITS", value: "12345" },
      { type: "SUBMIT_PHONE" },
    );
    expect(s.step).toBe("phone");
    expect(s.phone).toBeNull();
  });

  it("cancel from phone or otp returns to locked and clears the code", () => {
    const fromPhone = run(INITIAL_UNLOCK_STATE, { type: "OPEN_PHONE" }, { type: "CANCEL" });
    expect(fromPhone.step).toBe("locked");

    const fromOtp = run(
      INITIAL_UNLOCK_STATE,
      { type: "OPEN_PHONE", prefill: "+919000000001" },
      { type: "SUBMIT_PHONE" },
      { type: "SET_OTP", value: "48", by: "auto" },
      { type: "CANCEL" },
    );
    expect(fromOtp.step).toBe("locked");
    expect(fromOtp.otp).toBe("");
  });

  it("ignores phone and otp actions while locked", () => {
    const s = run(
      INITIAL_UNLOCK_STATE,
      { type: "SET_DIGITS", value: "9876543210" },
      { type: "SUBMIT_PHONE" },
      { type: "SET_OTP", value: DEMO_OTP, by: "user" },
      { type: "VERIFY" },
    );
    expect(s).toEqual(INITIAL_UNLOCK_STATE);
  });

  it("does not verify on a wrong code and clears it", () => {
    const s = run(
      INITIAL_UNLOCK_STATE,
      { type: "OPEN_PHONE", prefill: "+919000000001" },
      { type: "SUBMIT_PHONE" },
      { type: "SET_OTP", value: "1234", by: "user" },
    );
    expect(s.step).toBe("otp");
    expect(s.otp).toBe("");
    expect(s.otpError).toBe(true);
    expect(run(s, { type: "VERIFY" }).step).toBe("otp");
  });

  it("marks manual typing so the simulated auto-read stops", () => {
    const s = run(
      INITIAL_UNLOCK_STATE,
      { type: "OPEN_PHONE", prefill: "+919000000001" },
      { type: "SUBMIT_PHONE" },
      { type: "SET_OTP", value: "4", by: "user" },
    );
    expect(s.manualOtp).toBe(true);
    expect(s.otp).toBe("4");
  });

  it("strips non-digits from the OTP and caps it at four", () => {
    const s = run(
      INITIAL_UNLOCK_STATE,
      { type: "OPEN_PHONE", prefill: "+919000000001" },
      { type: "SUBMIT_PHONE" },
      { type: "SET_OTP", value: "48-21-9", by: "auto" },
    );
    expect(s.otp).toBe("4821");
  });

  it("reset returns to locked from any step", () => {
    const s = run(
      INITIAL_UNLOCK_STATE,
      { type: "OPEN_PHONE", prefill: "+919000000001" },
      { type: "SUBMIT_PHONE" },
      { type: "SET_OTP", value: DEMO_OTP, by: "auto" },
      { type: "VERIFY" },
      { type: "RESET" },
    );
    expect(s).toEqual(INITIAL_UNLOCK_STATE);
  });
});

describe("detailsUnlock helpers", () => {
  it("validates the demo code only", () => {
    expect(isValidOtp(DEMO_OTP)).toBe(true);
    expect(isValidOtp("0000")).toBe(false);
    expect(isValidOtp("482")).toBe(false);
  });

  it("digitsAt reveals a code one digit at a time", () => {
    expect(digitsAt(DEMO_OTP, 0)).toBe("");
    expect(digitsAt(DEMO_OTP, 2)).toBe("48");
    expect(digitsAt(DEMO_OTP, 9)).toBe("4821");
  });

  it("sanitizes phone input and drops a pasted country code", () => {
    expect(sanitizePhoneDigits("98765-43210")).toBe("9876543210");
    expect(sanitizePhoneDigits("+91 98765 43210")).toBe("9876543210");
    expect(sanitizePhoneDigits("98765432109999")).toBe("9876543210");
  });

  it("digitsFromPhone takes the last ten digits", () => {
    expect(digitsFromPhone("+919876543210")).toBe("9876543210");
    expect(digitsFromPhone(null)).toBe("");
  });

  it("canSubmitPhone needs a valid Indian mobile", () => {
    expect(canSubmitPhone("9876543210")).toBe(true);
    expect(canSubmitPhone("1234567890")).toBe(false);
    expect(canSubmitPhone("98765")).toBe(false);
  });

  it("masks the destination for display", () => {
    expect(maskPhoneForDisplay("+919876543210")).toBe("+91 98•••••210");
  });

  it("labels the locked dock pill per step", () => {
    expect(unlockPillLabel("locked")).toBe("Get details");
    expect(unlockPillLabel("phone")).toBe("Send OTP");
    expect(unlockPillLabel("otp")).toBe("Verifying…");
    expect(unlockPillLabel("verified")).toBe("New request");
  });
});
