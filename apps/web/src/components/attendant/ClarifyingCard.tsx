"use client";

import { useState } from "react";
import { BLOOD_GROUPS, type BloodGroup, type Component, type Language } from "@app/shared";
import { Reveal } from "@/components/ui/Reveal";
import {
  clarifyQuestion,
  formatBloodGroupSymbol,
} from "@/features/attendant/viewModel";
import type { RequiredField } from "@/features/types";

const UNITS_OPTIONS = [1, 2, 3, 4, 5, 6] as const;

/** Picks the lang tag for the question so CSS can choose a font that has the script. */
function scriptLang(text: string): "hi" | "gu" | undefined {
  if (/[ऀ-ॿ]/.test(text)) return "hi"; // Devanagari (Hindi, Marathi)
  if (/[઀-૿]/.test(text)) return "gu"; // Gujarati
  return undefined; // Latin: English and Hinglish stay in the serif
}

const COMPONENT_OPTIONS: ReadonlyArray<{ value: Component; label: string; text: string }> = [
  { value: "whole_blood", label: "Whole blood", text: "whole blood" },
  { value: "platelets", label: "Platelets", text: "platelets" },
  { value: "plasma", label: "Plasma", text: "plasma" },
];

const TYPING_PLACEHOLDERS: Record<RequiredField, string> = {
  bloodGroup: "O negative",
  units: "2 units",
  component: "whole blood, platelets or plasma",
  slipId: "4821",
};

type ClarifyingCardProps = {
  askField: RequiredField | null;
  /** the exact sentence the assistant is speaking now, so screen and voice match */
  spoken?: string;
  language?: Language;
  typing?: boolean;
  /** mic unavailable: also show tap options under the question */
  showOptions?: boolean;
  onTapGroup: (bloodGroup: BloodGroup) => void;
  onSubmitText: (text: string) => void;
};

/** 03 CLARIFYING: one question at a time with tap-chip fallbacks and live summary chips. */
export function ClarifyingCard({
  askField,
  spoken = "",
  language = "hi",
  typing = false,
  showOptions = false,
  onTapGroup,
  onSubmitText,
}: ClarifyingCardProps) {
  const [draft, setDraft] = useState("");
  const [slip, setSlip] = useState("");
  const [prevField, setPrevField] = useState(askField);
  if (askField !== prevField) {
    setPrevField(askField);
    setDraft("");
    setSlip("");
  }

  const question = spoken.trim() || clarifyQuestion(askField);
  const langAttr = language === "hi" ? "hi" : undefined;

  if (typing) {
    return (
      <div className="mid-body mid--c clr-card clr-card--typing">
        <h2 className="clr-q">{question}</h2>
        <form
          className="tx-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) onSubmitText(draft.trim());
            setDraft("");
          }}
        >
          <input
            className="tx-input"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            lang={langAttr}
            aria-label={question}
            placeholder={askField ? TYPING_PLACEHOLDERS[askField] : "O positive, 2 units, platelets, slip 4821"}
            enterKeyHint="send"
          />
        </form>
      </div>
    );
  }

  return (
    <div className="mid-body mid--c clr-card">
      <h2 className="clr-q" lang={scriptLang(question)}>
        <Reveal text={question} delay={50} />
      </h2>

      {!showOptions ? null : askField === "bloodGroup" ? (
        <div className="clr-grid clr-grid--4" role="group" aria-label="Blood group options">
          {BLOOD_GROUPS.map((g) => (
            <button
              key={g}
              type="button"
              className="clr-opt"
              onClick={() => onTapGroup(g)}
            >
              {formatBloodGroupSymbol(g)}
            </button>
          ))}
        </div>
      ) : askField === "units" ? (
        <div className="clr-grid clr-grid--3" role="group" aria-label="Units options">
          {UNITS_OPTIONS.map((u) => (
            <button
              key={u}
              type="button"
              className="clr-opt"
              onClick={() => onSubmitText(`${u} units`)}
            >
              {u}
            </button>
          ))}
        </div>
      ) : askField === "component" ? (
        <div className="clr-grid clr-grid--comp" role="group" aria-label="Component options">
          {COMPONENT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className="clr-opt clr-opt--text"
              onClick={() => onSubmitText(opt.text)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      ) : askField === "slipId" ? (
        <form
          className="clr-slip"
          onSubmit={(e) => {
            e.preventDefault();
            if (/^\d{4,6}$/.test(slip)) {
              onSubmitText(`slip ${slip}`);
            }
          }}
        >
          <input
            className="clr-slip__in"
            value={slip}
            inputMode="numeric"
            maxLength={6}
            aria-label="Blood bank slip number"
            placeholder="4821"
            onChange={(e) => setSlip(e.target.value.replace(/\D/g, ""))}
          />
          <button
            type="submit"
            className="clr-slip__go"
            disabled={!/^\d{4,6}$/.test(slip)}
          >
            OK
          </button>
        </form>
      ) : null}
    </div>
  );
}
