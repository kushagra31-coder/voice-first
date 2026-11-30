"use client";

import { useEffect, useRef } from "react";

const BARS = 9;

type WaveformProps = {
  /** mic level 0..1 */
  level: number;
  /** false = flat resting line, no animation loop */
  active: boolean;
};

/** Small live waveform for the Stop pill. Bars follow the mic level; transform only. */
export function Waveform({ level, active }: WaveformProps) {
  const refs = useRef<Array<HTMLSpanElement | null>>([]);
  const levelRef = useRef(level);

  useEffect(() => {
    levelRef.current = Math.max(0, Math.min(1, level));
  }, [level]);

  useEffect(() => {
    const set = (fn: (i: number) => number) => {
      for (let i = 0; i < BARS; i++) refs.current[i]?.style.setProperty("--h", fn(i).toFixed(3));
    };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!active || reduced) {
      set(() => (active ? 0.5 : 0.2));
      return;
    }
    let raf = 0;
    let t = 0;
    let smooth = levelRef.current;
    const tick = () => {
      t += 0.12;
      smooth += (levelRef.current - smooth) * 0.3;
      // taller in the middle, each bar on its own phase so it reads as a voice, not a pulse
      set((i) => {
        const env = 1 - Math.abs(i - (BARS - 1) / 2) / BARS;
        const wave = 0.55 + 0.45 * Math.sin(t * 2 + i * 1.3);
        return Math.min(1, 0.16 + env * smooth * 1.2 * wave);
      });
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [active]);

  return (
    <span className="wave" aria-hidden="true">
      {Array.from({ length: BARS }, (_, i) => (
        <span
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
        />
      ))}
    </span>
  );
}
