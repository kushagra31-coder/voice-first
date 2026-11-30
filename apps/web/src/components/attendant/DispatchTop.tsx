"use client";

import type { CSSProperties } from "react";
import type { HospitalDTO, RequestDTO } from "@app/shared";
import { PlusIcon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import { computeRadarDots, dispatchSummaryLine } from "@/features/attendant/viewModel";
import type { RequestFields } from "@/features/types";

type DispatchTopProps = {
  hospital: HospitalDTO | null;
  request: RequestDTO | null;
  fields: Partial<RequestFields>;
};

/** 05 DISPATCHING top card: hospital label, live 5 km donor radar, and confirmation counter. */
export function DispatchTop({ hospital, request, fields }: DispatchTopProps) {
  const dots = computeRadarDots(request?.alerts ?? []);
  const alerted = request?.funnel.alerted ?? 0;
  const confirmed = request?.confirmedCount ?? 0;
  const countText = request
    ? `${confirmed} of ${request.units} confirmed`
    : "Alerting donors\u2026";
  const summaryText = dispatchSummaryLine(request, fields);
  const radarLabel = request
    ? `Radar: ${alerted} ${alerted === 1 ? "donor" : "donors"} alerted within 5 kilometres, ${confirmed} confirmed`
    : "Radar: alerting donors within 5 kilometres";

  return (
    <div className="top__body dp-top__body">
      {hospital?.name ? <p className="t-kick dp-hosp">{hospital.name}</p> : null}

      <div className="dp-radar" role="img" aria-label={radarLabel}>
        <span className="dp-radar__ring" />
        <span className="dp-radar__ring" />
        <span className="dp-radar__ring" />
        <span className="dp-radar__lbl">5 km</span>
        <span className="dp-radar__sweep" aria-hidden="true" />
        <span className="dp-radar__hq" aria-hidden="true">
          <PlusIcon />
        </span>
        {dots.map((d) => (
          <span
            key={d.id}
            className={`dp-dot dp-dot--${d.state}`}
            style={{
              left: `${d.leftPct}%`,
              top: `${d.topPct}%`,
              "--d": `${d.delaySec}s`,
            } as CSSProperties}
          />
        ))}
      </div>

      <div className="dp-count" aria-live="polite">
        <Reveal text={countText} delay={45} />
      </div>
      {summaryText ? <p className="dp-sub">{summaryText}</p> : null}
    </div>
  );
}
