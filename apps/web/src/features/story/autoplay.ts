// Pure helpers for the /story autoplay scroll. No DOM, no React.

export const AUTOPLAY_DELAY_MS = 1500;
export const AUTOPLAY_DURATION_MS = 55_000;

/** True when the URL asks for autoplay (`/story?autoplay=1`). */
export function shouldAutoplay(search: string): boolean {
  return new URLSearchParams(search).get("autoplay") === "1";
}

/**
 * Scroll offset at `elapsedMs` for an even, linear pace from `startY` to `maxY`
 * over `durationMs`. Clamped, so it never overshoots the bottom.
 */
export function autoplayY(
  startY: number,
  maxY: number,
  elapsedMs: number,
  durationMs: number = AUTOPLAY_DURATION_MS,
): number {
  if (maxY <= startY) return Math.max(0, maxY);
  const t = Math.min(1, Math.max(0, elapsedMs / durationMs));
  return startY + (maxY - startY) * t;
}
