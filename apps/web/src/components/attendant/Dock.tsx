"use client";

import { KeyboardIcon, StopIcon } from "@/components/ui/icons";
import { Pill } from "./Pill";

type DockProps = {
  mode: "idle" | "listening";
  onPrimaryClick: () => void;
  onKeyboardClick?: () => void;
  onLangClick?: () => void;
  inert?: boolean;
};

export function Dock({
  mode,
  onPrimaryClick,
  onKeyboardClick,
  onLangClick,
  inert = false,
}: DockProps) {
  return (
    <div
      className="dock"
      inert={inert}
      aria-hidden={inert || undefined}
    >
      <button
        type="button"
        className="round t-dark"
        aria-label="Type instead"
        onClick={onKeyboardClick}
      >
        <KeyboardIcon />
      </button>
      {mode === "listening" ? (
        <Pill variant="listen" onClick={onPrimaryClick}>
          <StopIcon />
          Stop
        </Pill>
      ) : (
        <Pill onClick={onPrimaryClick}>Tap to speak</Pill>
      )}
      <button
        type="button"
        className="round t-dark"
        aria-label="Language: Hindi"
        onClick={onLangClick}
      >
        HI
      </button>
    </div>
  );
}
