// Text-to-speech via the browser's speechSynthesis, with the best available Indian voice.
import type { Language } from "@app/shared";
import { pickVoice, sttLang } from "./pure";

let voicesCache: SpeechSynthesisVoice[] = [];
let activeFinish: (() => void) | null = null;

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

/** Speak `text`; resolves when finished, cancelled, or on error (never rejects). Cancels anything already speaking. */
export async function speak(text: string, lang: Language, opts: { rate?: number } = {}): Promise<void> {
  if (!isSpeechSynthesisSupported() || !text.trim()) return;
  const voices = voicesCache.length ? voicesCache : await loadVoices();
  const synth = window.speechSynthesis;

  // Resolve any prior speak() promise immediately: Chrome cancel() doesn't always fire onerror.
  activeFinish?.();
  synth.cancel();
  if (synth.paused) synth.resume();

  const u = new SpeechSynthesisUtterance(text);
  const voice = pickVoice(voices, lang) as SpeechSynthesisVoice | null;
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? sttLang(lang);
  u.rate = opts.rate ?? 1;

  await new Promise<void>((resolve) => {
    let settled = false;
    // Chrome sometimes never fires onend for long utterances — safety timeout ~ 120 ms/char.
    const timer = setTimeout(() => finish(), Math.max(4000, text.length * 120));
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (activeFinish === finish) activeFinish = null;
      resolve();
    };
    activeFinish = finish;
    u.onend = finish;
    u.onerror = finish;
    synth.speak(u);
  });
}

/** Stop speaking immediately (barge-in when the user taps the mic). */
export function stopSpeaking(): void {
  activeFinish?.();
  if (isSpeechSynthesisSupported()) window.speechSynthesis.cancel();
}
