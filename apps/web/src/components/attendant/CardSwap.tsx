"use client";

import { useState, type ReactNode } from "react";

type CardSwapProps = {
  front: ReactNode;
  back: ReactNode;
  showBack: boolean;
  /** hide the whole card (Home screen) */
  inert?: boolean;
};

/**
 * One grey card, two layers. Switching blurs the old content out and the new one in,
 * so the card itself never disappears or jumps. The back layer is only mounted after its first use.
 */
export function CardSwap({ front, back, showBack, inert = false }: CardSwapProps) {
  const [backSeen, setBackSeen] = useState(showBack);
  if (showBack && !backSeen) setBackSeen(true);

  return (
    <div className="mid swap" inert={inert} aria-hidden={inert || undefined}>
      <div className={`swap__layer${showBack ? " is-off" : ""}`} inert={showBack} aria-hidden={showBack || undefined}>
        {front}
      </div>
      {backSeen ? (
        <div className={`swap__layer${showBack ? "" : " is-off"}`} inert={!showBack} aria-hidden={!showBack || undefined}>
          {back}
        </div>
      ) : null}
    </div>
  );
}
