"use client";

import type { Language } from "@app/shared";
import { LazyBlurText as BlurText } from "@/components/ui/LazyBlurText";

type TranscriptCardProps = {
  interim: string;
  language?: Language;
};

export function TranscriptCard({ interim, language = "hi" }: TranscriptCardProps) {
  const words = interim.trim() ? interim.trim().split(/\s+/) : [];
  const hasDevanagari = /[\u0900-\u097F]/.test(interim);
  const langAttr = hasDevanagari || language === "hi" ? "hi" : undefined;

  return (
    <div className="mid">
      <div className="mid__h">
        <h2>Transcript</h2>
        <span className="live-tag">
          <i aria-hidden="true" />
          LIVE
        </span>
      </div>
      <p className="tx" lang={langAttr}>
        {words.map((word, i) => (
          // keyed by position: finished words stay put, only newly heard words blur into focus
          <span
            key={i}
            className={`inline-flex align-top mr-[.28em]${i === words.length - 1 ? " interim" : ""}`}
          >
            <BlurText text={word} effect="blur" distance={0} trigger="load" delay={0} stepDuration={0.3} blur={8} />
          </span>
        ))}
        <span className="caret" aria-hidden="true" />
      </p>
    </div>
  );
}
