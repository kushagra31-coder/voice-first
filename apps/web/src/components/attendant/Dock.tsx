"use client";

import { KeyboardIcon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import { Waveform } from "./Waveform";
import type { Language } from "@app/shared";
import { Pill } from "./Pill";

type DockProps = {
  mode: "idle" | "listening" | "confirming";
  onPrimaryClick: () => void;
  onKeyboardClick?: () => void;
  inert?: boolean;
  /** mic level 0..1 and whether the mic is live (drives the waveform in the Stop pill) */
  level?: number;
  active?: boolean;
  language?: Language;
  langOpen?: boolean;
  onLanguageClick?: () => void;
  onYes?: () => void;
  onNo?: () => void;
};

export function Dock({
  mode,
  onPrimaryClick,
  onKeyboardClick,
  inert = false,
  level = 0,
  active = false,
  language = "hi",
  langOpen = false,
  onLanguageClick,
  onYes,
  onNo,
}: DockProps) {
  if (mode === "confirming") {
    return (
      <div className="dock" inert={inert} aria-hidden={inert || undefined}>
        <div className="split">
          <Pill onClick={onYes}>Yes</Pill>
          <Pill variant="dark" onClick={onNo}>
            No
          </Pill>
        </div>
      </div>
    );
  }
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
      {mode === "listening" && langOpen ? (
        <Pill onClick={onPrimaryClick} ariaLabel="Done">
          <Reveal text="Done" delay={60} />
        </Pill>
      ) : mode === "listening" ? (
        <Pill variant="listen" onClick={onPrimaryClick} ariaLabel="Stop listening">
          <Waveform level={level} active={active} />
        </Pill>
      ) : (
        <Pill onClick={onPrimaryClick}>Tap to speak</Pill>
      )}
      <button
        type="button"
        className="round t-dark"
        aria-label="Change language"
        aria-expanded={langOpen}
        onClick={onLanguageClick}
      >
        {language.toUpperCase()}
      </button>
    </div>
  );
}
