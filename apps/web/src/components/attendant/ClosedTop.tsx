"use client";

import type { RequestDTO } from "@app/shared";
import { CheckIcon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import { closedHeadline, formatDuration } from "@/features/attendant/viewModel";

type ClosedTopProps = {
  request: RequestDTO | null;
};

/** 06 CLOSED top card: green check badge, fulfilled donor count headline, and elapsed time. */
export function ClosedTop({ request }: ClosedTopProps) {
  const acceptedCount = request
    ? request.alerts.filter((a) => a.status === "accepted").length
    : 0;
  const headline = closedHeadline(acceptedCount, request?.status);
  const duration = request
    ? formatDuration(request.createdAt, request.closedAt ?? request.updatedAt)
    : null;
  const subtitle = duration ? `Request closed \u00B7 ${duration}` : "Request closed";

  return (
    <div className="top__body cls-top__body">
      <div className="cls-ok" aria-hidden="true">
        <CheckIcon />
      </div>
      <h1 className="t-title cls-title">
        <Reveal text={headline} delay={60} />
      </h1>
      <p className="cls-sub">{subtitle}</p>
    </div>
  );
}
