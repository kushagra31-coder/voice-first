"use client";

import { lazy, Suspense, type ComponentProps } from "react";

const OptionWheel = lazy(() => import("./OptionWheel"));

export function LazyOptionWheel(props: ComponentProps<typeof OptionWheel>) {
  return (
    <Suspense fallback={null}>
      <OptionWheel {...props} />
    </Suspense>
  );
}
