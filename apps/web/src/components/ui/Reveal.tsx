"use client";

import { LazyBlurText as BlurText } from "./LazyBlurText";

type RevealProps = {
  text: string;
  className?: string;
  /** ms between words */
  delay?: number;
};

/**
 * Blur-reveal in place (no direction, no travel). Remounts on every text change (key=text),
 * so changed text blurs back into focus.
 */
export function Reveal({ text, className = "", delay = 70 }: RevealProps) {
  return (
    <BlurText
      key={text}
      text={text}
      effect="blur"
      distance={0}
      trigger="load"
      animateBy="words"
      delay={delay}
      stepDuration={0.35}
      blur={10}
      className={`justify-center text-center ${className}`}
    />
  );
}
