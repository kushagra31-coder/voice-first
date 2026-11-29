"use client";

import type { Language } from "@app/shared";

type TranscriptCardProps = {
  interim: string;
  language?: Language;
};

function splitLastWord(text: string): { head: string; tail: string } {
  const trimmed = text.trimEnd();
  if (!trimmed) return { head: "", tail: "" };
  const match = /^([\s\S]*\s)(\S+)$/.exec(trimmed);
  if (match) {
    return { head: match[1], tail: match[2] };
  }
  return { head: "", tail: trimmed };
}

export function TranscriptCard({ interim, language = "hi" }: TranscriptCardProps) {
  const { head, tail } = splitLastWord(interim);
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
        {head}
        {tail ? <span className="interim">{tail}</span> : null}
        <span className="caret" aria-hidden="true" />
      </p>
    </div>
  );
}
