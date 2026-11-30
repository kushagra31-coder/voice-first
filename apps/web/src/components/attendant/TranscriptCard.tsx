"use client";

import { Fragment, useState } from "react";
import type { Language } from "@app/shared";
import { LazyBlurText as BlurText } from "@/components/ui/LazyBlurText";

type TranscriptCardProps = {
  interim: string;
  language?: Language;
  /** keyboard mode: show a text field instead of the live transcript */
  typing?: boolean;
  onSubmitText?: (text: string) => void;
};

export function TranscriptCard({ interim, language = "hi", typing = false, onSubmitText }: TranscriptCardProps) {
  const [draft, setDraft] = useState("");
  const words = interim.trim() ? interim.trim().split(/\s+/) : [];
  const hasDevanagari = /[\u0900-\u097F]/.test(interim);
  const langAttr = hasDevanagari || language === "hi" ? "hi" : undefined;

  return (
    <div className="mid-body">
      <div className="mid__h">
        <h2>Transcript</h2>
        <span className="live-tag">
          <i aria-hidden="true" />
          LIVE
        </span>
      </div>
      {typing ? (
        <form
          className="tx-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) onSubmitText?.(draft);
            setDraft("");
          }}
        >
          <input
            className="tx-input"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            lang={langAttr}
            aria-label="Type your request"
            placeholder="O positive, 2 units, platelets, slip 4821"
            enterKeyHint="send"
          />
        </form>
      ) : (
      <p className="tx" lang={langAttr}>
        {words.map((word, i) => (
          // keyed by position: finished words stay put, only newly heard words blur into focus
          <Fragment key={i}>
            {i > 0 ? " " : null}
            <span className={`inline-flex align-top${i === words.length - 1 ? " interim" : ""}`}>
              <BlurText text={word} effect="blur" distance={0} trigger="load" delay={0} stepDuration={0.3} blur={8} />
            </span>
          </Fragment>
        ))}
        <span className="caret" aria-hidden="true" />
      </p>
      )}
    </div>
  );
}
