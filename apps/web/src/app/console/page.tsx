import { Suspense } from "react";
import { ConsoleApp } from "@/components/console/ConsoleApp";

// Static page: all data is fetched on the client (useSearchParams needs a Suspense boundary).
export default function ConsolePage() {
  return (
    <Suspense fallback={null}>
      <ConsoleApp />
    </Suspense>
  );
}
