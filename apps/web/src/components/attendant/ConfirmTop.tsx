"use client";

import type { HospitalDTO } from "@app/shared";
import type { RequestFields } from "@/features/types";
import { ticketGlyph, ticketParts } from "@/features/attendant/confirmView";

type ConfirmTopProps = {
  hospital: HospitalDTO | null;
  fields: Partial<RequestFields>;
};

/**
 * Confirming top card: a request ticket. The hospital is the kicker, the blood group is the
 * anchor glyph, and the summary line sits under it. Each changed part re-blur-ins on its own
 * (every part is keyed on its own value).
 */
export function ConfirmTop({ hospital, fields }: ConfirmTopProps) {
  const kicker = [hospital?.name, hospital?.city].filter(Boolean).join(" · ");
  const glyph = ticketGlyph(fields);
  const parts = ticketParts(fields);

  return (
    <div className="top__body cf-ticket">
      <p className="t-kick cf-ticket__kick">{kicker}</p>
      <h1 className="cf-ticket__glyph">
        <span key={glyph} className="cf-ticket__blood">
          {glyph}
        </span>
      </h1>
      <p className="cf-ticket__line">
        <span key={parts.units} className="cf-ticket__part">
          {parts.units}
        </span>
        {" · "}
        <span key={parts.component} className="cf-ticket__part">
          {parts.component}
        </span>
        {" · "}
        <span key={parts.slip} className="cf-ticket__part">
          {parts.slip}
        </span>
      </p>
    </div>
  );
}
