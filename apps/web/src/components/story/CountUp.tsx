"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
import { animate, useInView } from "motion/react";

type Props = {
  to: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  reduced: boolean;
};

/** Counts from 0 to `to` once it scrolls into view. Final value is the initial text (static/no-JS safe). */
export function CountUp({ to, decimals = 0, prefix = "", suffix = "", reduced }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const fmt = (v: number) => `${prefix}${v.toFixed(decimals)}${suffix}`;

  // Set the start value before paint so the final number never flashes.
  useLayoutEffect(() => {
    if (ref.current && !reduced) ref.current.textContent = fmt(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  useEffect(() => {
    const node = ref.current;
    if (!node || reduced || !inView) return;
    const controls = animate(0, to, {
      duration: 1.8,
      ease: "easeOut",
      onUpdate: (v) => {
        node.textContent = fmt(v);
      },
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, reduced, to, decimals, prefix, suffix]);

  return (
    <span ref={ref}>
      {fmt(to)}
    </span>
  );
}
