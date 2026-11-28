// Mic stream with browser noise suppression → live level (for the waveform) + noise-without-speech detection.
import { createNoiseDetector, rms } from "./pure";

export type MicLevelHandle = { stop(): void; markSpeech(): void };

export type MicLevelOptions = {
  /** Called ~every animation frame with a 0..1 level. Drive the waveform from this (transform/opacity only). */
  onLevel?: (level: number) => void;
  /** Called once when loud audio continues for `noiseWindowMs` without any recognized speech. */
  onNoise?: () => void;
  noiseThreshold?: number;
  noiseWindowMs?: number;
};

/**
 * Opens the mic with noiseSuppression/echoCancellation and measures its level.
 * Call `markSpeech()` whenever an interim transcript arrives so the noise detector knows speech is happening.
 * Throws if permission is denied (caller maps it to STT_ERROR not-allowed).
 */
export async function startMicLevel(opts: MicLevelOptions = {}): Promise<MicLevelHandle> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true },
  });
  const ctx = new AudioContext();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);

  const buf = new Float32Array(analyser.fftSize);
  const detector = createNoiseDetector({ threshold: opts.noiseThreshold ?? 0.08, windowMs: opts.noiseWindowMs ?? 3000 });
  let speechAt = 0;
  let raf = 0;
  let stopped = false;

  const tick = () => {
    if (stopped) return;
    analyser.getFloatTimeDomainData(buf);
    const level = Math.min(1, rms(buf) * 4);
    opts.onLevel?.(level);
    const now = performance.now();
    const speaking = now - speechAt < 800;
    if (detector.push(level, now, speaking)) opts.onNoise?.();
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  return {
    markSpeech: () => {
      speechAt = performance.now();
    },
    stop: () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close();
    },
  };
}
