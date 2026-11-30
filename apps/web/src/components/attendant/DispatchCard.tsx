"use client";

import type { RequestDTO } from "@app/shared";
import { alertStatusView, formatPhoneDisplay } from "@/features/attendant/viewModel";
import type { PhoneStep } from "@/features/types";

type DispatchCardProps = {
  request: RequestDTO | null;
  phoneStep: PhoneStep;
  attendantPhoneMasked?: string | null;
};

/** 05 DISPATCHING grey card: live list of donors within 5 km and their response status. */
export function DispatchCard({
  request,
  phoneStep,
  attendantPhoneMasked,
}: DispatchCardProps) {
  const alerts = request?.alerts ?? [];

  let phoneNote: string | null = null;
  if (phoneStep === "done" || attendantPhoneMasked) {
    phoneNote = "Your number is shared with confirmed donors.";
  } else if (phoneStep === "saving") {
    phoneNote = "Sharing your number\u2026";
  } else if (phoneStep === "confirming") {
    phoneNote = "Say yes to share your number, or tap the share icon.";
  }

  return (
    <div className="mid-body dp-card">
      <div className="mid__h">
        <h2>Donors</h2>
        <span className="dp-aside">within 5 km</span>
      </div>

      <div className="dp-scroll">
        {!request ? (
          <p className="dp-empty">Finding eligible donors within 5 km…</p>
        ) : alerts.length === 0 ? (
          <p className="dp-empty">
            No eligible donors within 5 km right now. Call the blood bank for backup contacts.
          </p>
        ) : (
          <ul className="dp-donors" aria-live="polite">
            {alerts.map((alert) => {
              const sv = alertStatusView(alert);
              const contact = formatPhoneDisplay(alert.phone ?? alert.phoneMasked);
              return (
                <li key={alert.id} className={`dp-donor dp-donor--${sv.tone}`}>
                  <span className="dp-donor__n">
                    <i aria-hidden="true" />
                    {alert.donor.name}
                  </span>
                  <span className={`dp-donor__s dp-chip dp-chip--${sv.tone}`}>
                    {sv.label}
                  </span>
                  <span className="dp-donor__m">
                    {alert.distanceKm.toFixed(1)} km · {alert.etaMinutes} min · {contact}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {phoneNote ? <p className="dp-note">{phoneNote}</p> : null}
    </div>
  );
}
