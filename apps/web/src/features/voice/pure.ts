import type { Language } from "@app/shared";

export type VoiceLike = { lang: string; name: string; localService: boolean };

export type NoiseDetectorOptions = {
  threshold: number;
  windowMs: number;
};

export type NoiseDetector = {
  push(level: number, nowMs: number, speechDetected: boolean): boolean;
  reset(): void;
};

const STT_LANG_MAP: Record<Language, string> = {
  hi: "hi-IN",
  mr: "mr-IN",
  gu: "gu-IN",
  en: "en-IN",
};

/** Returns true only when recognition confidence is known (> 0) and below 0.75. */
export function isLowConfidence(c?: number): boolean {
  return c !== undefined && c > 0 && c < 0.75;
}

/** Computes root mean square amplitude of PCM audio samples. */
export function rms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    sumSq += samples[i] * samples[i];
  }
  return Math.sqrt(sumSq / samples.length);
}

/** Detects sustained background noise without speech over a continuous window. */
export function createNoiseDetector({ threshold, windowMs }: NoiseDetectorOptions): NoiseDetector {
  let loudSince: number | null = null;
  let fired = false;

  return {
    push(level: number, nowMs: number, speechDetected: boolean): boolean {
      if (speechDetected || level < threshold) {
        loudSince = null;
        fired = false;
        return false;
      }
      if (fired) return false;
      if (loudSince === null) {
        loudSince = nowMs;
      }
      if (nowMs - loudSince >= windowMs) {
        fired = true;
        return true;
      }
      return false;
    },
    reset(): void {
      loudSince = null;
      fired = false;
    },
  };
}

/** Maps an app language code to a BCP-47 speech recognition locale. */
export function sttLang(lang: Language): string {
  return STT_LANG_MAP[lang];
}

function normalizeLang(lang: string): string {
  return lang.replace(/_/g, "-").toLowerCase();
}

function exactLang(target: string): (normalized: string) => boolean {
  return (normalized) => normalized === target;
}

const VOICE_CANDIDATES: Record<Language, ReadonlyArray<(normalized: string) => boolean>> = {
  hi: [exactLang("hi-in")],
  mr: [exactLang("mr-in"), exactLang("hi-in")],
  gu: [exactLang("gu-in"), exactLang("hi-in")],
  en: [exactLang("en-in"), (n) => n === "en" || n.startsWith("en-")],
};

/** Selects the best TTS voice for the requested language, preferring local voices. */
export function pickVoice(voices: VoiceLike[], lang: Language): VoiceLike | null {
  const candidates = VOICE_CANDIDATES[lang];
  for (const matches of candidates) {
    const group = voices.filter((voice) => matches(normalizeLang(voice.lang)));
    if (group.length > 0) {
      return group.find((voice) => voice.localService) ?? group[0];
    }
  }
  return null;
}
