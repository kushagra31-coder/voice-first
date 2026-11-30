"use client";

import { useState, type FormEvent } from "react";
import { CheckIcon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import {
  OTP_LENGTH,
  isValidOtp,
  maskPhoneForDisplay,
  type UnlockStep,
} from "@/features/attendant/detailsUnlock";

type VerifyCardProps = {
  step: UnlockStep;
  digits: string;
  phone: string | null;
  otp: string;
  otpError: boolean;
  manualOtp: boolean;
  onDigitsChange: (value: string) => void;
  onSubmitPhone: () => void;
  onOtpChange: (value: string) => void;
  onCancel: () => void;
};

type VerifyView = "phone" | "otp";

/**
 * Back layer of the Dispatching/Closed CardSwap while details are locked:
 * phone entry, then the OTP cells that fill from the (simulated) SMS.
 */
export function VerifyCard({
  step,
  digits,
  phone,
  otp,
  otpError,
  manualOtp,
  onDigitsChange,
  onSubmitPhone,
  onOtpChange,
  onCancel,
}: VerifyCardProps) {
  // keep the last view while the card fades out, so Cancel or Verified does not flip the content
  const [view, setView] = useState<VerifyView>(step === "otp" ? "otp" : "phone");
  if (step === "phone" && view !== "phone") setView("phone");
  if (step === "otp" && view !== "otp") setView("otp");

  if (view === "phone") {
    const submit = (e: FormEvent) => {
      e.preventDefault();
      onSubmitPhone();
    };
    return (
      <div className="mid-body dp-verify">
        <div className="mid__h">
          <h2>Verify your mobile</h2>
          <button type="button" className="dp-close" onClick={onCancel}>
            Cancel
          </button>
        </div>
        <form className="dp-phone__form" onSubmit={submit}>
          <p className="dp-phone__hint">
            Names and numbers of donors unlock after a one-time code to your mobile.
          </p>
          <label className="dp-verify__label" htmlFor="dp-verify-phone">
            Your mobile number
          </label>
          <div className="dp-phone__row">
            <span className="dp-phone__pre" aria-hidden="true">
              +91
            </span>
            <input
              id="dp-verify-phone"
              className="dp-phone__in"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              maxLength={10}
              placeholder="9876543210"
              value={digits}
              onChange={(e) => onDigitsChange(e.target.value)}
            />
          </div>
        </form>
      </div>
    );
  }

  // OTP view
  const matched = isValidOtp(otp);
  const shownPhone = phone ? maskPhoneForDisplay(phone) : "";
  let status: { text: string; tone: "reading" | "error" | "ok" | "manual" };
  if (otpError) status = { text: "That code doesn't match. Try again.", tone: "error" };
  else if (matched) status = { text: "Verified", tone: "ok" };
  else if (manualOtp) status = { text: `Enter the ${OTP_LENGTH}-digit code`, tone: "manual" };
  else status = { text: "Reading OTP from SMS…", tone: "reading" };

  const cells = Array.from({ length: OTP_LENGTH }, (_, i) => otp[i] ?? "");
  const nextIndex = Math.min(otp.length, OTP_LENGTH - 1);

  return (
    <div className="mid-body dp-verify">
      <div className="mid__h">
        <h2>Enter the code</h2>
        <button type="button" className="dp-close" onClick={onCancel}>
          Cancel
        </button>
      </div>

      <p className="dp-verify__sent">OTP sent to {shownPhone}</p>

      <div className={`dp-otp${matched ? " dp-otp--ok" : ""}${otpError ? " dp-otp--error" : ""}`}>
        <div className="dp-otp__cells" aria-hidden="true">
          {cells.map((digit, i) => (
            <span
              key={`${i}:${digit}`}
              className={`dp-otp__cell${digit ? " is-filled" : ""}${!matched && i === nextIndex && !digit ? " is-next" : ""}`}
            >
              {digit}
            </span>
          ))}
        </div>
        <input
          className="dp-otp__input"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={OTP_LENGTH}
          value={otp}
          aria-label="One-time code"
          onChange={(e) => onOtpChange(e.target.value)}
        />
      </div>

      <div
        className={`dp-otp__status dp-otp__status--${status.tone}`}
        aria-live="polite"
      >
        {status.tone === "reading" ? (
          <span className="dp-otp__dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        ) : null}
        {matched ? <CheckIcon /> : null}
        <Reveal text={status.text} delay={40} />
      </div>

      <p className="dp-verify__demo">Demo: OTP auto-filled</p>
    </div>
  );
}
