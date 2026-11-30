"use client";

import type { Language } from "@app/shared";
import { LazyOptionWheel } from "@/components/ui/LazyOptionWheel";

export const LANGUAGES: ReadonlyArray<{ code: Language; label: string }> = [
  { code: "hi", label: "हिन्दी" },
  { code: "mr", label: "मराठी" },
  { code: "gu", label: "ગુજરાતી" },
  { code: "en", label: "English" },
];

type LangCardProps = {
  language: Language;
  onPick: (l: Language) => void;
};

/** Language picker that takes the place of the grey card: a centred option wheel. */
export function LangCard({ language, onPick }: LangCardProps) {
  const start = Math.max(0, LANGUAGES.findIndex((l) => l.code === language));
  return (
    <div className="mid-body langcard">
      <div className="mid__h">
        <h2>Language</h2>
      </div>
      <div className="langcard__wheel">
        <LazyOptionWheel
          items={LANGUAGES.map((l) => l.label)}
          defaultSelected={start}
          onChange={(i) => {
            const l = LANGUAGES[i];
            if (l) onPick(l.code);
          }}
          side="center"
          fontSize={2.7}
          spacing={1.45}
          tilt={0}
          blur={1.5}
          fade={0.32}
          minOpacity={0.12}
          textColor="#8a8a8a"
          activeColor="#ffffff"
          ariaLabel="Language"
        />
      </div>
    </div>
  );
}
