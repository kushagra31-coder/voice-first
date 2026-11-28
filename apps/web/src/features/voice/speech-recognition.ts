// Thin, framework-free wrapper around the Web Speech API (Chrome/Edge: webkitSpeechRecognition).
// One utterance per start(): continuous=false, interim results on. The attendant machine decides what to do next.
import type { Language } from "@app/shared";
import { sttLang } from "./pure";

export type SttError = "not-allowed" | "no-speech" | "network" | "audio-capture" | "aborted" | "unsupported" | "other";

export type SttHandlers = {
  onStart?: () => void;
  /** Live text while the user is speaking. */
  onInterim?: (text: string) => void;
  /**
   * Final text of the utterance. `confidence` is 0 when the browser doesn't know (common for hi-IN).
   * `alternatives` = up to 5 candidate transcripts (best first, includes `text`) — pick the one that parses best.
   */
  onFinal: (text: string, confidence: number, alternatives: string[]) => void;
  onError?: (error: SttError) => void;
  /** Always called last, after final/error. */
  onEnd?: () => void;
};

// Minimal structural types — lib.dom does not ship SpeechRecognition types.
type RecognitionAlternative = { transcript: string; confidence: number };
type RecognitionResult = { isFinal: boolean; length: number; [i: number]: RecognitionAlternative };
type RecognitionEvent = { resultIndex: number; results: { length: number; [i: number]: RecognitionResult } };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionCtor = new () => Recognition;

function getCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getCtor() !== null;
}

function mapError(error: string): SttError {
  switch (error) {
    case "not-allowed":
    case "service-not-allowed":
      return "not-allowed";
    case "no-speech":
      return "no-speech";
    case "network":
      return "network";
    case "audio-capture":
      return "audio-capture";
    case "aborted":
      return "aborted";
    default:
      return "other";
  }
}

export type SttSession = { stop(): void; abort(): void };

/** Start listening for one utterance. Returns a handle to stop early (STOP button) or abort (barge-in / unmount). */
export function listenOnce(lang: Language, h: SttHandlers): SttSession {
  const Ctor = getCtor();
  if (!Ctor) {
    queueMicrotask(() => {
      h.onError?.("unsupported");
      h.onEnd?.();
    });
    return { stop() {}, abort() {} };
  }

  const rec = new Ctor();
  rec.lang = sttLang(lang);
  rec.continuous = false;
  rec.interimResults = true;
  rec.maxAlternatives = 5; // pick the alternative that parses best (helps with medical words)

  let finalText = "";
  let finalConfidence = 0;
  let finalAlternatives: string[] = [];
  let errored = false;

  rec.onstart = () => h.onStart?.();
  rec.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      const alt = r?.[0];
      if (!r || !alt) continue;
      if (r.isFinal) {
        const prefix = finalText;
        finalText += alt.transcript;
        finalConfidence = Math.max(finalConfidence, alt.confidence || 0);
        const alts: string[] = [];
        for (let j = 0; j < r.length; j++) {
          const t = r[j]?.transcript;
          if (t) alts.push((prefix + t).trim());
        }
        finalAlternatives = alts;
      } else {
        interim += alt.transcript;
      }
    }
    if (interim) h.onInterim?.(finalText + interim);
  };
  rec.onerror = (e) => {
    errored = true;
    h.onError?.(mapError(e.error));
  };
  rec.onend = () => {
    const text = finalText.trim();
    if (!errored) {
      if (text) h.onFinal(text, finalConfidence, finalAlternatives.length ? finalAlternatives : [text]);
      else h.onError?.("no-speech");
    }
    h.onEnd?.();
  };

  try {
    rec.start();
  } catch {
    queueMicrotask(() => {
      h.onError?.("other");
      h.onEnd?.();
    });
  }
  return { stop: () => rec.stop(), abort: () => rec.abort() };
}
