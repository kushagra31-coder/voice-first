"use client";

import { KeyboardIcon, PhoneIcon, PlusIcon, ShareIcon, StopIcon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import { Waveform } from "./Waveform";
import type { Language } from "@app/shared";
import { Pill } from "./Pill";

type DockProps = {
  mode: "idle" | "listening" | "clarifying" | "confirming" | "dispatching" | "closed";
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
  bloodBankPhone?: string | null;
  phoneOpen?: boolean;
  phoneShared?: boolean;
  onSharePhoneClick?: () => void;
  onCancelRequest?: () => void;
  onNewRequest?: () => void;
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
  bloodBankPhone = null,
  phoneOpen = false,
  phoneShared = false,
  onSharePhoneClick,
  onCancelRequest,
  onNewRequest,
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

  if (mode === "dispatching") {
    return (
      <div className="dock" inert={inert} aria-hidden={inert || undefined}>
        <button
          type="button"
          className={`round t-dark${phoneShared ? " dp-share--done" : ""}`}
          aria-label="Share phone number"
          aria-expanded={phoneOpen}
          onClick={onSharePhoneClick}
        >
          <ShareIcon />
        </button>
        {bloodBankPhone ? (
          <a className="pill dp-call" href={`tel:${bloodBankPhone}`}>
            <PhoneIcon />
            Call blood bank
          </a>
        ) : (
          <Pill className="dp-call">
            <PhoneIcon />
            Call blood bank
          </Pill>
        )}
        <button
          type="button"
          className="round t-dark"
          aria-label="Stop request"
          onClick={onCancelRequest}
        >
          <StopIcon />
        </button>
      </div>
    );
  }

  if (mode === "closed") {
    return (
      <div className="dock" inert={inert} aria-hidden={inert || undefined}>
        <Pill onClick={onNewRequest}>
          <PlusIcon />
          New request
        </Pill>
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
      {(mode === "listening" || mode === "clarifying") && langOpen ? (
        <Pill onClick={onPrimaryClick} ariaLabel="Done">
          <Reveal text="Done" delay={60} />
        </Pill>
      ) : mode === "listening" ? (
        <Pill variant="listen" onClick={onPrimaryClick} ariaLabel="Stop listening">
          <Waveform level={level} active={active} />
        </Pill>
      ) : mode === "clarifying" ? (
        active ? (
          <Pill variant="listen" onClick={onPrimaryClick} ariaLabel="Stop listening">
            <Waveform level={level} active={active} />
          </Pill>
        ) : (
          <Pill onClick={onPrimaryClick} ariaLabel="Answer">
            <Reveal text="Answer" delay={60} />
          </Pill>
        )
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
