"use client";

import type { RequestDTO } from "@app/shared";
import { alertStatusView, plural } from "@/features/attendant/viewModel";

type LockedDonorsCardProps = {
  request: RequestDTO | null;
};

/**
 * Dispatching grey card while donor details are locked. Counts and redacted rows only:
 * no donor name or phone number is rendered, so none can reach the DOM.
 */
export function LockedDonorsCard({ request }: LockedDonorsCardProps) {
  const alerts = request?.alerts ?? [];
  const alerted = request?.funnel.alerted ?? 0;
  const confirmed = request?.confirmedCount ?? 0;

  return (
    <div className="mid-body dp-card dp-lock">
      <div className="mid__h">
        <h2>Donors</h2>
        <span className="dp-aside">within 5 km</span>
      </div>

      {request ? (
        <div className="dp-lock__head">
          <p className="dp-lock__count" aria-live="polite">
            <span className="dp-lock__n">{confirmed}</span>
            <span className="dp-lock__label">{plural(confirmed, "donor", "donors")} confirmed</span>
          </p>
          <p className="dp-lock__alt">{alerted} alerted within 5 km</p>
        </div>
      ) : null}

      <div className="dp-scroll">
        {!request ? (
          <p className="dp-empty">Finding eligible donors within 5 km…</p>
        ) : alerts.length === 0 ? (
          <p className="dp-empty">No eligible donors within 5 km right now.</p>
        ) : (
          <ul className="dp-donors" aria-label="Donor details are locked">
            {alerts.map((alert) => {
              const sv = alertStatusView(alert);
              return (
                <li key={alert.id} className={`dp-donor dp-donor--${sv.tone} dp-donor--redacted`}>
                  <span className="dp-donor__n">
                    <i aria-hidden="true" />
                    <span className="dp-redact dp-redact--name" aria-hidden="true" />
                  </span>
                  <span className={`dp-donor__s dp-chip dp-chip--${sv.tone}`}>{sv.label}</span>
                  <span className="dp-donor__m">
                    <span className="dp-redact dp-redact--meta" aria-hidden="true" />
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="dp-note">Names and numbers unlock after you verify your mobile.</p>
    </div>
  );
}
