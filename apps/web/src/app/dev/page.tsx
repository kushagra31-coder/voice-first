// DEV HARNESS — not part of the product. Unstyled test page for voice, parser, API and sockets (task A06).
import { env } from "@/lib/env";

export default function DevPage() {
  return (
    <main>
      <h1>/dev harness</h1>
      <p>API: {env.apiUrl}</p>
      <p>Demo mode: {String(env.demoMode)}</p>
    </main>
  );
}
