"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

const ANGLES = [0, 60, 120, 180, 240, 300] as const;

export type MarkVariant = "static" | "orb" | "loader";

type MarkProps = {
  variant: MarkVariant;
  /** Mic level 0..1 when variant="orb". */
  level?: number;
  /** Whether the orb is actively listening. When false, renders at rest without rAF. */
  active?: boolean;
  className?: string;
  ariaLabel?: string;
  /** variant="loader": called at the end of every turn (the point where it can stop seamlessly). */
  onCycle?: () => void;
};

export function Mark({
  variant,
  level = 0,
  active = false,
  className,
  ariaLabel,
  onCycle,
}: MarkProps) {
  const barRefs = useRef<Array<SVGRectElement | null>>([]);
  const levelRef = useRef(level);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    levelRef.current = Math.max(0, Math.min(1, level));
  }, [level]);

  useEffect(() => {
    if (typeof window === "undefined" || !("matchMedia" in window)) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (variant !== "orb") return;

    const setAll = (val: string) => {
      for (let i = 0; i < ANGLES.length; i++) {
        barRefs.current[i]?.style.setProperty("--s", val);
      }
    };

    if (!active) {
      setAll("0.8");
      return;
    }

    if (reducedMotion) {
      setAll("1");
      return;
    }

    let rafId = 0;
    let t = 0;
    let smooth = levelRef.current;

    const tick = () => {
      t += 0.05;
      smooth += (levelRef.current - smooth) * 0.25;
      for (let i = 0; i < ANGLES.length; i++) {
        const bar = barRefs.current[i];
        if (bar) {
          const s = 0.8 + smooth * 0.6 * (0.65 + 0.35 * Math.sin(t * 2.1 + i * 1.7));
          bar.style.setProperty("--s", s.toFixed(3));
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [variant, active, reducedMotion]);

  const baseClass =
    variant === "orb" ? "orb" : variant === "loader" ? "mark-loader" : "mark-still";
  const mergedClass = className ? `${baseClass} ${className}` : baseClass;

  const defaultLabel =
    variant === "orb"
      ? active
        ? "Listening, live voice level"
        : "Haan"
      : "Haan";

  const orbStaticValue = active && reducedMotion ? "1" : "0.8";

  return (
    <div className={mergedClass} role="img" aria-label={ariaLabel ?? defaultLabel}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <g
          className="g"
          fill="currentColor"
          onAnimationIteration={variant === "loader" ? onCycle : undefined}
        >
          {ANGLES.map((angle, i) => {
            let style: CSSProperties | undefined;
            if (variant === "loader") {
              style = { animationDelay: `${i * 0.07}s` };
            } else if (variant === "orb" && (!active || reducedMotion)) {
              style = { "--s": orbStaticValue } as CSSProperties;
            }
            return (
              <g key={angle} transform={`translate(100 100) rotate(${angle})`}>
                <rect
                  ref={(el) => {
                    barRefs.current[i] = el;
                  }}
                  className="b"
                  x="12"
                  y="4"
                  width="56"
                  height="20"
                  rx="10"
                  style={style}
                />
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
