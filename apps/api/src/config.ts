// Every env var has a safe default so the API starts with NO .env file (hackathon rule).
// `config` is a mutable object on purpose: tests flip values like `config.autoVerify = false`.

function bool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

function num(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return value === undefined || value.trim() === "" || Number.isNaN(n) ? fallback : n;
}

function list(value: string | undefined, fallback: string): string[] {
  return (value && value.trim() !== "" ? value : fallback)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

const env = process.env;

export const config = {
  port: num(env.PORT, 4000),
  mongoUrl: env.MONGO_URL || "mongodb://localhost:27017/blood",
  corsOrigins: list(env.CORS_ORIGIN, "http://localhost:3000"),
  publicWebUrl: (env.PUBLIC_WEB_URL || "http://localhost:3000").replace(/\/$/, ""),

  autoVerify: bool(env.AUTO_VERIFY, true),
  demoMode: bool(env.DEMO_MODE, true),
  demoAutoAccept: bool(env.DEMO_AUTO_ACCEPT, false),
  callFallbackSeconds: num(env.CALL_FALLBACK_SECONDS, 45),
  seedOnStart: bool(env.SEED_ON_START, true),

  // Optional integrations. Empty = "key not set" → simulated.
  whatsappToken: env.WHATSAPP_TOKEN || "",
  whatsappPhoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID || "",
  exotelSid: env.EXOTEL_SID || "",
  exotelToken: env.EXOTEL_TOKEN || "",
  exotelCallerId: env.EXOTEL_CALLER_ID || "",
  sarvamApiKey: env.SARVAM_API_KEY || "",
};

export type Config = typeof config;
