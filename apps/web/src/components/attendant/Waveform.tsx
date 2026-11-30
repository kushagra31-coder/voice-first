"use client";

import { useEffect, useRef } from "react";

// Voice "cloud": thin vertical capsules, a pale back layer and a solid front layer per column.
const COLS = 17;
const BAR = 4; // capsule width, px
const PITCH = 8; // column spacing, px
const H = 40; // canvas height, px
const WAVE_WIDTH = (COLS - 1) * PITCH + BAR; // 132 px
const CENTER = (COLS - 1) / 2;
const BACK_ALPHA = 0.35;

/** Lens/diamond silhouette with a small fixed per-column irregularity, as fractions of H. */
const SHAPE = Array.from({ length: COLS }, (_, i) => {
  const x = (i - CENTER) / (CENTER + 1);
  return (0.22 + 0.78 * (1 - x * x)) * (0.9 + 0.1 * Math.sin(i * 2.3 + 0.7));
});

type WaveformProps = {
  /** mic level 0..1 */
  level: number;
  /** false = calm resting shape, no animation loop */
  active: boolean;
};

/** Draws one round-ended capsule centred on the canvas height; heights below BAR become a dot. */
function capsule(ctx: CanvasRenderingContext2D, x: number, h: number) {
  const half = Math.max(0, Math.min(H, h) - BAR) / 2;
  ctx.beginPath();
  ctx.moveTo(x, H / 2 - half);
  ctx.lineTo(x, H / 2 + half);
  ctx.stroke();
}

/** Paints one frame. `smooth` is the smoothed mic level, `t` the animation clock. */
function paint(ctx: CanvasRenderingContext2D, color: string, smooth: number, t: number, active: boolean) {
  ctx.clearRect(0, 0, WAVE_WIDTH, H);
  ctx.strokeStyle = color;
  ctx.lineWidth = BAR;
  ctx.lineCap = "round";
  for (let i = 0; i < COLS; i++) {
    const x = BAR / 2 + i * PITCH;
    // each column on its own phase so it shimmers; the front layer moves a bit more than the back
    const back = active
      ? H * SHAPE[i] * (0.25 + 0.75 * smooth) * (0.75 + 0.25 * Math.sin(t * 2.2 + i * 1.1))
      : H * SHAPE[i] * 0.45;
    const front = active ? back * (0.5 + 0.3 * Math.sin(t * 3.1 + i * 1.7 + 1)) : back * 0.5;
    ctx.globalAlpha = BACK_ALPHA;
    capsule(ctx, x, back);
    ctx.globalAlpha = 1;
    capsule(ctx, x, front);
  }
}

/** Live voice cloud for the Stop pill. Canvas, so round ends stay round at any height; mic level only. */
export function Waveform({ level, active }: WaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const levelRef = useRef(level);

  useEffect(() => {
    levelRef.current = Math.max(0, Math.min(1, level));
  }, [level]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    // backing store at device pixels so it stays crisp on high-DPI phones
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(WAVE_WIDTH * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(canvas.width / WAVE_WIDTH, 0, 0, canvas.height / H, 0, 0);
    // the pill sets the text colour (white); the cloud follows it
    const color = getComputedStyle(canvas).color;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!active || reduced) {
      paint(ctx, color, levelRef.current, 0, active);
      return;
    }

    let raf = 0;
    let t = 0;
    let smooth = levelRef.current;
    const tick = () => {
      t += 0.08;
      smooth += (levelRef.current - smooth) * 0.3;
      paint(ctx, color, smooth, t, true);
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [active]);

  return <canvas ref={canvasRef} className="wave" aria-hidden="true" />;
}
