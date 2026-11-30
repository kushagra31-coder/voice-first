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
  /** True when the text so far already answers what was asked: the turn then ends after a short pause. */
  isComplete?: (text: string) => boolean;
};

/** Pause after which a complete answer is sent / an unfinished one is still waited for / hard stop. */
const COMPLETE_PAUSE_MS = 700;
const INCOMPLETE_PAUSE_MS = 1900;
const MAX_TURN_MS = 12000;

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

/** Chrome sometimes returns later segments (esp. hi-IN, gu-IN) without a leading space: "मुझेखून". Add one. */
function joinSegments(a: string, b: string): string {
  if (!a) return b;
  if (!b) return a;
  return /\s$/.test(a) || /^\s/.test(b) ? a + b : `${a} ${b}`;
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
  // Continuous: Chrome would otherwise finalize at the first breath ("O negative…" and nothing else).
  // We decide when the sentence is over ourselves (see schedule()).
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 5; // pick the alternative that parses best (helps with medical words)

  let fullText = "";
  let finalConfidence = 0;
  let finalAlternatives: string[] = [];
  let errored = false;
  let aborted = false;
  let ended = false;
  let turnTimer: ReturnType<typeof setTimeout> | null = null;
  let capTimer: ReturnType<typeof setTimeout> | null = null;
  let stopTimer: ReturnType<typeof setTimeout> | null = null;

  const clearTimers = () => {
    if (turnTimer) clearTimeout(turnTimer);
    if (capTimer) clearTimeout(capTimer);
    if (stopTimer) clearTimeout(stopTimer);
    turnTimer = null;
    capTimer = null;
    stopTimer = null;
  };
  const deliverEnd = () => {
    if (ended) return;
    ended = true;
    clearTimers();
    if (!aborted && !errored) {
      const text = fullText.trim();
      if (text) {
        // alternatives only describe the last final segment; if interim words were flushed, use the full text
        const alts = finalAlternatives.length && finalAlternatives[0] === text ? finalAlternatives : [text, ...finalAlternatives.filter((a) => a !== text)];
        h.onFinal(text, finalConfidence, alts);
      } else h.onError?.("no-speech");
    }
    h.onEnd?.();
  };
  const finish = () => {
    if (ended || aborted) return;
    try {
      rec.stop(); // Chrome flushes what it has, then onend delivers the final text
    } catch {
      /* already stopped */
    }
    // Some Android Chrome builds occasionally hang after rec.stop() without firing onend.
    stopTimer ??= setTimeout(deliverEnd, 1000);
  };
  /** End of turn: soon after the pause when the sentence is complete, later when something is still missing. */
  const schedule = () => {
    if (turnTimer) clearTimeout(turnTimer);
    const complete = h.isComplete?.(fullText) ?? false;
    turnTimer = setTimeout(finish, complete ? COMPLETE_PAUSE_MS : INCOMPLETE_PAUSE_MS);
    capTimer ??= setTimeout(finish, MAX_TURN_MS);
  };

  rec.onstart = () => {
    if (!aborted) h.onStart?.();
  };
  rec.onresult = (e) => {
    if (aborted || ended) return;
    // Rebuild from ALL results every time (continuous mode re-sends earlier ones on some Android builds).
    let finals = "";
    let lastFinalPrefix = "";
    let interim = "";
    let alts: string[] = [];
    let conf = 0;
    for (let i = 0; i < e.results.length; i++) {
      const r = e.results[i];
      const alt = r?.[0];
      if (!r || !alt) continue;
      if (r.isFinal) {
        lastFinalPrefix = finals;
        finals = joinSegments(finals, alt.transcript);
        conf = Math.max(conf, alt.confidence || 0);
        alts = [];
        for (let j = 0; j < r.length; j++) {
          const t = r[j]?.transcript;
          if (t) alts.push(joinSegments(lastFinalPrefix, t).trim());
        }
      } else {
        interim = joinSegments(interim, alt.transcript);
      }
    }
    fullText = joinSegments(finals, interim).trim();
    finalConfidence = conf;
    finalAlternatives = alts;
    if (fullText) {
      h.onInterim?.(fullText);
      schedule();
    }
  };
  rec.onerror = (e) => {
    if (aborted || ended) return;
    errored = true;
    h.onError?.(mapError(e.error));
  };
  rec.onend = () => {
    deliverEnd();
  };

  try {
    rec.start();
  } catch {
    queueMicrotask(() => {
      if (aborted || ended) return;
      ended = true;
      h.onError?.("other");
      h.onEnd?.();
    });
  }
  return {
    stop: () => finish(),
    abort: () => {
      aborted = true; // an aborted session must not deliver anything
      clearTimers();
      try {
        rec.abort();
      } catch {
        /* already stopped */
      }
    },
  };
}
