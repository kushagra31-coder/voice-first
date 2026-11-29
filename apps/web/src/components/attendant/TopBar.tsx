"use client";

import { BackIcon, SlidersIcon } from "@/components/ui/icons";

type TopBarProps = {
  leftKind: "settings" | "back";
  onLeftClick?: () => void;
  onLangClick?: () => void;
  brandHidden?: boolean;
  inert?: boolean;
};

export function TopBar({
  leftKind,
  onLeftClick,
  onLangClick,
  brandHidden = false,
  inert = false,
}: TopBarProps) {
  return (
    <header
      className="bar"
      inert={inert}
      aria-hidden={inert || undefined}
    >
      <button
        type="button"
        className="round round--sm bare"
        aria-label={leftKind === "settings" ? "Settings" : "Back"}
        onClick={onLeftClick}
      >
        {leftKind === "settings" ? <SlidersIcon /> : <BackIcon />}
      </button>
      <span className="brand" aria-hidden={brandHidden || undefined}>
        Haan
      </span>
      <button
        type="button"
        className="lang bare"
        aria-label="Language: Hindi"
        onClick={onLangClick}
      >
        HI
      </button>
    </header>
  );
}
