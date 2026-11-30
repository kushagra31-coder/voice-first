"use client";

import { useState } from "react";
import { normalizeIndianPhone } from "@/features/attendant/viewModel";
import type { PhoneStep } from "@/features/types";

type PhoneShareCardProps = {
  phoneStep: PhoneStep;
  pendingPhone: string | null;
  attendantPhoneMasked: string | null;
  onSavePhone: (phone: string) => void;
  onSkipPhone: () => void;
  onClose: () => void;
};

function initialDigits(pendingPhone: string | null): string {
  if (!pendingPhone) return "";
  return pendingPhone.replace(/\D/g, "").slice(-10);
}

/** Back layer of Dispatching CardSwap: lets the attendant enter or skip their callback number. */
export function PhoneShareCard({
  phoneStep,
  pendingPhone,
  attendantPhoneMasked,
  onSavePhone,
  onSkipPhone,
  onClose,
}: PhoneShareCardProps) {
  const [digits, setDigits] = useState(() => initialDigits(pendingPhone));
  const [seenPending, setSeenPending] = useState(pendingPhone);
  if (pendingPhone !== seenPending) {
    setSeenPending(pendingPhone);
    setDigits(initialDigits(pendingPhone));
  }

  const normalized = normalizeIndianPhone(digits);

  return (
    <div className="mid-body dp-phone">
      <div className="mid__h">
        <h2>Your number</h2>
        <button type="button" className="dp-close" onClick={onClose}>
          Done
        </button>
      </div>

      {phoneStep === "done" || attendantPhoneMasked ? (
        <div className="dp-phone__done">
          <p className="dp-phone__saved">
            {attendantPhoneMasked ?? "Number shared with donors."}
          </p>
          <p className="dp-phone__hint">
            Confirmed donors can call you directly.
          </p>
        </div>
      ) : (
        <form
          className="dp-phone__form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!normalized) return;
            onSavePhone(normalized);
            onClose();
          }}
        >
          <p className="dp-phone__hint">
            So confirmed donors can call you directly.
          </p>
          <div className="dp-phone__row">
            <span className="dp-phone__pre" aria-hidden="true">
              +91
            </span>
            <input
              className="dp-phone__in"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              aria-label="10-digit mobile number"
              placeholder="9876543210"
              value={digits}
              onChange={(e) => setDigits(e.target.value.replace(/\D/g, "").slice(0, 10))}
            />
          </div>
          <div className="dp-phone__actions">
            <button
              type="submit"
              className="dp-phone__btn dp-phone__btn--save"
              disabled={normalized === null}
            >
              Share
            </button>
            <button
              type="button"
              className="dp-phone__btn dp-phone__btn--skip"
              onClick={() => {
                onSkipPhone();
                onClose();
              }}
            >
              Skip
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
