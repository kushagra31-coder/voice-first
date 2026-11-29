"use client";

import { useEffect, useState } from "react";
import { Reveal } from "@/components/ui/Reveal";

type IdleCardProps = {
  city: string | null | undefined;
  hospitalName: string | null | undefined;
  onChangeLocation?: () => void;
  inert?: boolean;
};

export function IdleCard({
  city,
  hospitalName,
  onChangeLocation,
  inert = false,
}: IdleCardProps) {
  // start the reveal once the card has faded in (home -> idle transition)
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (inert) return;
    const id = window.setTimeout(() => setShown(true), 560);
    return () => window.clearTimeout(id);
  }, [inert]);
  const show = shown && !inert;

  return (
    <div
      className="mid mid--c"
      inert={inert}
      aria-hidden={inert || undefined}
    >
      <div className="loc">
        <span>{show && city ? <Reveal text={city} delay={40} /> : null}</span>
        <b>{show && hospitalName ? <Reveal text={hospitalName} delay={90} /> : null}</b>
        <button
          className="t-link loc__chg"
          type="button"
          onClick={onChangeLocation}
        >
          Change location
        </button>
      </div>
    </div>
  );
}
