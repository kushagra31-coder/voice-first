import type { RequestDTO } from "@app/shared";
import {
  bloodGlyph,
  canVerify,
  componentLabel,
  funnelCounts,
  statusInfo,
  timeAgo,
} from "@/features/console/consoleModel";

type RequestCardProps = {
  request: RequestDTO;
  selected: boolean;
  busy: boolean;
  nowMs: number;
  onSelect: () => void;
  onVerify: () => void;
};

export function RequestCard({ request, selected, busy, nowMs, onSelect, onVerify }: RequestCardProps) {
  const info = statusInfo(request.status);
  const funnel = funnelCounts(request);
  const progress = request.units > 0 ? Math.min(1, request.confirmedCount / request.units) : 0;

  return (
    <article className={`cn-card${selected ? " is-selected" : ""}`}>
      <button type="button" className="cn-card__hit" onClick={onSelect} aria-pressed={selected}>
        <span className="cn-card__row">
          <span className="cn-glyph" aria-label={`Blood group ${request.bloodGroup}`}>
            {bloodGlyph(request.bloodGroup)}
          </span>
          <span className="cn-card__meta">
            <span className={`cn-chip cn-chip--${info.tone}`}>{info.label}</span>
            <span className="cn-time">{timeAgo(request.createdAt, nowMs)}</span>
          </span>
        </span>

        <span className="cn-card__title">
          {request.units} {request.units === 1 ? "unit" : "units"} · {componentLabel(request.component)}
        </span>
        <span className="cn-card__slip">
          Slip {request.slipId} · {request.code}
        </span>

        <span className="cn-progress" aria-hidden="true">
          <span className="cn-progress__bar" style={{ transform: `scaleX(${progress})` }} />
        </span>
        <span className="cn-card__confirm">
          {request.confirmedCount} of {request.units} confirmed
        </span>

        <span className="cn-funnel">
          <span className="cn-funnel__cell">
            <span className="cn-funnel__n">{funnel.alerted}</span>
            <span className="cn-funnel__l">Alerted</span>
          </span>
          <span className="cn-funnel__cell">
            <span className="cn-funnel__n">{funnel.accepted}</span>
            <span className="cn-funnel__l">Accepted</span>
          </span>
          <span className="cn-funnel__cell">
            <span className="cn-funnel__n">{funnel.declined}</span>
            <span className="cn-funnel__l">Declined</span>
          </span>
        </span>
      </button>

      {canVerify(request) ? (
        <div className="cn-card__actions">
          <button type="button" className="cn-btn cn-btn--red" onClick={onVerify} disabled={busy}>
            {busy ? "Checking slip…" : "Verify slip"}
          </button>
        </div>
      ) : null}
    </article>
  );
}
