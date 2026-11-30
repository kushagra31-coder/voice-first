"use client";

import { useEffect, useRef } from "react";
import { digitsAt } from "./detailsUnlock";

/** Minimal local typing for the WebOTP API (navigator.credentials.get with `otp`). */
type OtpCredential = Credential & { code?: string };
type OtpCredentialRequest = CredentialRequestOptions & {
  otp: { transport: string[] };
};
type OtpCredentialsContainer = {
  get: (options: OtpCredentialRequest) => Promise<Credential | null>;
};

export const OTP_READ_DELAY_MS = 1200;
export const OTP_DIGIT_STEP_MS = 120;

type UseOtpAutofillOptions = {
  /** true while the OTP step is on screen and the user has not typed */
  active: boolean;
  /** the code the simulated SMS carries */
  code: string;
  /** called with the code so far: "4", "48", "482", "4821" */
  onFill: (partial: string) => void;
};

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Simulates Android SMS auto-read. After ~1.2 s the code fills digit by digit (120 ms apart).
 * Where WebOTP exists, a real SMS code wins if it arrives first and stops the simulation.
 * Every timer and the WebOTP request are cleaned up when `active` turns off or on unmount.
 */
export function useOtpAutofill({ active, code, onFill }: UseOtpAutofillOptions): void {
  const onFillRef = useRef(onFill);
  useEffect(() => {
    onFillRef.current = onFill;
  });

  useEffect(() => {
    if (!active) return;

    let finished = false;
    const timers: number[] = [];
    const controller = new AbortController();

    const finish = () => {
      finished = true;
      timers.forEach((id) => window.clearTimeout(id));
    };

    const reduced = prefersReducedMotion();
    timers.push(
      window.setTimeout(() => {
        if (finished) return;
        if (reduced) {
          finished = true;
          onFillRef.current(code);
          return;
        }
        for (let n = 1; n <= code.length; n += 1) {
          timers.push(
            window.setTimeout(() => {
              if (!finished) onFillRef.current(digitsAt(code, n));
            }, n * OTP_DIGIT_STEP_MS),
          );
        }
      }, OTP_READ_DELAY_MS),
    );

    // WebOTP: only where the browser supports it; otherwise the simulation is the only source
    const credentials = typeof navigator !== "undefined" ? (navigator.credentials as OtpCredentialsContainer | undefined) : undefined;
    if ("OTPCredential" in window && credentials) {
      credentials
        .get({ otp: { transport: ["sms"] }, signal: controller.signal })
        .then((credential) => {
          const sms = credential as OtpCredential | null;
          if (finished || !sms?.code) return;
          finish();
          onFillRef.current(sms.code.replace(/\D/g, "").slice(0, code.length));
        })
        .catch(() => {
          // aborted on cleanup, or WebOTP unavailable: the simulation carries on
        });
    }

    return () => {
      finish();
      controller.abort();
    };
  }, [active, code]);
}
