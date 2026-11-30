import type { AlertSummaryDTO, RequestDTO } from "@app/shared";
import type { Api } from "@/lib/api";
import { useRequestActivity } from "@/features/console/useConsole";
import {
  alertStatusLabel,
  bloodGlyph,
  componentLabel,
  formatClock,
  maskName,
  statusInfo,
} from "@/features/console/consoleModel";

type RequestDetailProps = {
  api: Api;
  request: RequestDTO;
};

function donorName(alert: AlertSummaryDTO): string {
  return alert.status === "accepted" ? alert.donor.name : maskName(alert.donor.name);
}

function donorPhone(alert: AlertSummaryDTO): string {
  return alert.status === "accepted" && alert.phone ? alert.phone : alert.phoneMasked;
}

export function RequestDetail({ api, request }: RequestDetailProps) {
  const info = statusInfo(request.status);
  const { items: activity, error: activityError } = useRequestActivity(
    api,
    request.hospital.slug,
    request.id,
    request.updatedAt,
  );

  return (
    <section className="cn-detail__inner" aria-label={`Request ${request.code}`}>
      <header className="cn-detail__head">
        <span className="cn-glyph cn-glyph--lg" aria-label={`Blood group ${request.bloodGroup}`}>
          {bloodGlyph(request.bloodGroup)}
        </span>
        <div className="cn-detail__headtext">
          <h2 className="cn-detail__title">
            {request.units} {request.units === 1 ? "unit" : "units"} · {componentLabel(request.component)}
          </h2>
          <p className="cn-detail__sub">
            Slip {request.slipId} · {request.code} · <span className={`cn-chip cn-chip--${info.tone}`}>{info.label}</span>
          </p>
        </div>
      </header>

      {request.transcript ? <blockquote className="cn-quote">{request.transcript}</blockquote> : null}

      <h3 className="cn-section">Donors ({request.alerts.length})</h3>
      {request.alerts.length === 0 ? (
        <p className="cn-muted">No eligible donors yet. Backup contacts are on the blood bank phone list.</p>
      ) : (
        <ul className="cn-donors">
          {request.alerts.map((alert) => (
            <li key={alert.id} className={`cn-donor cn-donor--${alert.status}`}>
              <span className="cn-donor__main">
                <span className="cn-donor__name">{donorName(alert)}</span>
                <span className="cn-donor__phone">{donorPhone(alert)}</span>
              </span>
              <span className="cn-donor__side">
                <span className="cn-donor__status">{alertStatusLabel(alert)}</span>
                <span className="cn-donor__eta">
                  {alert.distanceKm} km · ETA {alert.etaMinutes} min
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}

      <h3 className="cn-section">Event log</h3>
      {activityError ? (
        <p className="cn-muted">Could not load the log right now.</p>
      ) : activity.length === 0 ? (
        <p className="cn-muted">No events yet.</p>
      ) : (
        <ol className="cn-log">
          {activity.map((a) => (
            <li key={a.id} className="cn-log__row">
              <span className="cn-log__time">{formatClock(a.createdAt)}</span>
              <span className="cn-log__msg">{a.message}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
