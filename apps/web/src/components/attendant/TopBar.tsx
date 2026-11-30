"use client";

import { BackIcon, SlidersIcon } from "@/components/ui/icons";

type TopBarProps = {
  leftKind: "settings" | "back";
  onLeftClick?: () => void;
  brandHidden?: boolean;
  inert?: boolean;
};

export function TopBar({
  leftKind,
  onLeftClick,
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
      <span aria-hidden="true" />
    </header>
  );
}
