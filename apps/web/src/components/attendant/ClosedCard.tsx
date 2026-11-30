"use client";

import type { RequestDTO } from "@app/shared";
import { PhoneIcon } from "@/components/ui/icons";
import {
  alertStatusView,
  formatBloodGroupSymbol,
  formatPhoneDisplay,
  formatUnits,
  formatUnneededNote,
} from "@/features/attendant/viewModel";

type ClosedCardProps = {
  request: RequestDTO | null;
  /** donor details still locked: counts and redacted rows only, no Call links */
  locked?: boolean;
};

/** 06 CLOSED grey card: confirmed donors with direct Call links and summary header. */
export function ClosedCard({ request, locked = false }: ClosedCardProps) {
  const accepted = request
    ? request.alerts.filter((a) => a.status === "accepted")
    : [];
  const aside = request
    ? `${formatBloodGroupSymbol(request.bloodGroup)} \u00B7 ${formatUnits(request.units)}`
    : "";
  const unneededNote = request ? formatUnneededNote(request.alerts) : null;

  if (locked) {
    return (
      <div className="mid-body cls-card dp-lock">
        <div className="mid__h">
          <h2>Donors</h2>
          {aside ? <span className="dp-aside">{aside}</span> : null}
        </div>

        {accepted.length > 0 ? (
          <p className="dp-lock__count" aria-live="polite">
            <span className="dp-lock__n">{accepted.length}</span>
            <span className="dp-lock__label">
              {accepted.length === 1 ? "donor on the way" : "donors on the way"}
            </span>
          </p>
        ) : null}

        <div className="dp-scroll">
          {accepted.length === 0 ? (
            <p className="dp-empty">Request fulfilled.</p>
          ) : (
            <ul className="dp-donors" aria-label="Donor details are locked">
              {accepted.map((alert) => {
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

  return (
    <div className="mid-body cls-card">
      <div className="mid__h">
        <h2>Donors</h2>
        {aside ? <span className="dp-aside">{aside}</span> : null}
      </div>

      <div className="dp-scroll">
        {accepted.length === 0 ? (
          <p className="dp-empty">Request fulfilled.</p>
        ) : (
          <ul className="dp-donors">
            {accepted.map((alert) => {
              const statusText =
                alert.progress === "donated"
                  ? "Donated"
                  : alert.progress === "arrived"
                    ? "Arrived"
                    : `ETA ${alert.etaMinutes} min`;
              const contact = formatPhoneDisplay(alert.phone ?? alert.phoneMasked);
              return (
                <li
                  key={alert.id}
                  className="dp-donor dp-donor--coming dp-donor--call"
                >
                  <span className="dp-donor__n">
                    <i aria-hidden="true" />
                    {alert.donor.name}
                  </span>
                  <span className="dp-donor__m">
                    {statusText} · {contact}
                  </span>
                  {alert.phone ? (
                    <a
                      className="cls-callbtn t-light"
                      href={`tel:${alert.phone}`}
                      aria-label={`Call ${alert.donor.name}`}
                    >
                      <PhoneIcon />
                      Call
                    </a>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {unneededNote ? <p className="dp-note">{unneededNote}</p> : null}
    </div>
  );
}
