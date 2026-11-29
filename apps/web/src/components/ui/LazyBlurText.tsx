"use client";

import { lazy, Suspense, type ComponentProps } from "react";

// `motion` is ~50 KB gzipped: keep it out of the first-load bundle (AGENTS.md §5).
// Until it arrives the text is already laid out (invisible), so nothing shifts when the reveal starts.
const BlurText = lazy(() => import("./BlurText"));

export function LazyBlurText(props: ComponentProps<typeof BlurText>) {
  return (
    <Suspense fallback={<span aria-hidden="true" style={{ opacity: 0 }}>{props.text}</span>}>
      <BlurText {...props} />
    </Suspense>
  );
}
