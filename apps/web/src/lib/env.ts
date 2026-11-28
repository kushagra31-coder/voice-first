// NEXT_PUBLIC_* values are inlined at build time (Docker build args / Vercel env).
export const env = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000",
  demoMode: (process.env.NEXT_PUBLIC_DEMO_MODE ?? "true") !== "false",
} as const;
