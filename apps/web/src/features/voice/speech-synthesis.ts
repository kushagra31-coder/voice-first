// Text-to-speech via the browser's speechSynthesis, with the best available Indian voice.
import type { Language } from "@app/shared";
import { pickVoice, speechEnvelope, sttLang } from "./pure";

let voicesCache: SpeechSynthesisVoice[] = [];

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return Promise.resolve([]);
  const now = window.speechSynthesis.getVoices();
  if (now.length) return Promise.resolve((voicesCache = now));
  // Chrome loads voices async; wait for voiceschanged (max 1.5 s).
  return new Promise((resolve) => {
    const done = () => resolve((voicesCache = window.speechSynthesis.getVoices()));
    window.speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1500);
  });
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

type Envelope = {
  /** A word/sentence boundary fired: pulse the level. */
  boundary(): void;
  /** Stop the rAF loop and emit a final level 0. Idempotent. */
  stop(): void;
};

/** Current speaking envelope loop, so stopSpeaking() and a new speak() can end it. */
let activeEnvelope: Envelope | null = null;

/** Starts the synthetic level loop (no audio is available to analyse, so the level is driven by events). */
function startEnvelope(onLevel: (level: number) => void): Envelope {
  const startedAt = performance.now();
  let lastBoundary: number | null = null;
  let rafId = 0;
  let stopped = false;
  const tick = () => {
    const now = performance.now();
    onLevel(speechEnvelope(now - startedAt, lastBoundary === null ? null : now - lastBoundary));
    rafId = window.requestAnimationFrame(tick);
  };
  tick();
  return {
    boundary() {
      lastBoundary = performance.now();
    },
    stop() {
      if (stopped) return;
      stopped = true;
      window.cancelAnimationFrame(rafId);
      onLevel(0);
    },
  };
}

function endEnvelope(env: Envelope | null): void {
  if (!env) return;
  env.stop();
  if (activeEnvelope === env) activeEnvelope = null;
}

/**
 * Speak `text`; resolves when finished, cancelled, or on error (never rejects). Cancels anything already speaking.
 * `onLevel` gets a synthetic 0..1 "speaking" level while the utterance plays, and 0 when it ends.
 */
export async function speak(
  text: string,
  lang: Language,
  opts: { rate?: number; onLevel?: (level: number) => void } = {},
): Promise<void> {
  if (!isSpeechSynthesisSupported() || !text.trim()) return;
  const voices = voicesCache.length ? voicesCache : await loadVoices();
  const synth = window.speechSynthesis;
  endEnvelope(activeEnvelope);
  synth.cancel();

  const u = new SpeechSynthesisUtterance(text);
  const voice = pickVoice(voices, lang) as SpeechSynthesisVoice | null;
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? sttLang(lang);
  u.rate = opts.rate ?? 1;

  await new Promise<void>((resolve) => {
    let env: Envelope | null = null;
    let done = false;
    // Chrome sometimes never fires onend for long utterances — safety timeout ~ 120 ms/char.
    const timer = setTimeout(finish, Math.max(4000, text.length * 120));
    function finish() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      endEnvelope(env);
      resolve();
    }
    u.onstart = () => {
      if (!opts.onLevel || done) return;
      env = startEnvelope(opts.onLevel);
      activeEnvelope = env;
    };
    u.onboundary = () => env?.boundary();
    u.onend = finish;
    u.onerror = finish;
    synth.speak(u);
  });
}

/** Stop speaking immediately (barge-in when the user taps the mic). */
export function stopSpeaking(): void {
  endEnvelope(activeEnvelope);
  if (isSpeechSynthesisSupported()) window.speechSynthesis.cancel();
}
