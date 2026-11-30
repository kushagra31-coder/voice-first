"use client";

import { BackIcon, KeyboardIcon, PhoneIcon, PlusIcon, ShareIcon, StopIcon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import { unlockPillLabel, type UnlockStep } from "@/features/attendant/detailsUnlock";
import type { Language } from "@app/shared";
import { Waveform } from "./Waveform";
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
  /** Confirming: a field picker is open. Yes/No give way to Cancel and Done. */
  editing?: boolean;
  onEditDone?: () => void;
  onEditCancel?: () => void;
  bloodBankPhone?: string | null;
  phoneOpen?: boolean;
  phoneShared?: boolean;
  onSharePhoneClick?: () => void;
  onCancelRequest?: () => void;
  onNewRequest?: () => void;
  /** donor details unlock; "verified" (the default) shows the normal dispatching/closed dock */
  detailsStep?: UnlockStep;
  canSubmitPhone?: boolean;
  onGetDetails?: () => void;
  onSubmitPhone?: () => void;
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
  editing = false,
  onEditDone,
  onEditCancel,
  bloodBankPhone = null,
  phoneOpen = false,
  phoneShared = false,
  onSharePhoneClick,
  onCancelRequest,
  onNewRequest,
  detailsStep = "verified",
  canSubmitPhone = false,
  onGetDetails,
  onSubmitPhone,
}: DockProps) {
  if (mode === "confirming" && editing) {
    // picker open: Cancel discards the draft, Done applies it. The spacer keeps Done centred.
    return (
      <div className="dock" inert={inert} aria-hidden={inert || undefined}>
        <button
          type="button"
          className="round t-dark"
          aria-label="Cancel change"
          onClick={onEditCancel}
        >
          <BackIcon />
        </button>
        <Pill onClick={onEditDone} ariaLabel="Done">
          <Reveal text="Done" delay={60} />
        </Pill>
        <span className="cf-dock-spacer" aria-hidden="true" />
      </div>
    );
  }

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

  if (mode === "dispatching" && detailsStep !== "verified") {
    return (
      <div className="dock" inert={inert} aria-hidden={inert || undefined}>
        {bloodBankPhone ? (
          <a
            className="round t-dark dp-callbb"
            href={`tel:${bloodBankPhone}`}
            aria-label="Call blood bank"
          >
            <PhoneIcon />
          </a>
        ) : (
          <button
            type="button"
            className="round t-dark dp-callbb"
            aria-label="Blood bank number not set"
            disabled
          >
            <PhoneIcon />
          </button>
        )}
        <LockedPill
          step={detailsStep}
          canSubmitPhone={canSubmitPhone}
          onGetDetails={onGetDetails}
          onSubmitPhone={onSubmitPhone}
        />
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

  if (mode === "closed" && detailsStep !== "verified") {
    return (
      <div className="dock" inert={inert} aria-hidden={inert || undefined}>
        <LockedPill
          step={detailsStep}
          canSubmitPhone={canSubmitPhone}
          onGetDetails={onGetDetails}
          onSubmitPhone={onSubmitPhone}
        />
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

/** Centre red pill while donor details are locked: Get details, Send OTP, Verifying. */
function LockedPill({
  step,
  canSubmitPhone,
  onGetDetails,
  onSubmitPhone,
}: {
  step: UnlockStep;
  canSubmitPhone: boolean;
  onGetDetails?: () => void;
  onSubmitPhone?: () => void;
}) {
  const label = unlockPillLabel(step);
  if (step === "locked") {
    return (
      <Pill onClick={onGetDetails} ariaLabel={label}>
        <Reveal text={label} delay={60} />
      </Pill>
    );
  }
  if (step === "phone") {
    return (
      <Pill onClick={onSubmitPhone} ariaLabel={label} disabled={!canSubmitPhone}>
        <Reveal text={label} delay={60} />
      </Pill>
    );
  }
  return (
    <Pill ariaLabel={label} disabled>
      <Reveal text={label} delay={60} />
    </Pill>
  );
}
