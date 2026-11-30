import { Router } from "express";
import type { ConfigDTO } from "@app/shared";
import { config } from "../config";
import { voiceCallEnabled, whatsappEnabled } from "../services/notify";

export const configRouter = Router();

/** GET /api/config — endpoint 2. Only status strings, never key values. */
configRouter.get("/", (_req, res) => {
  const body: ConfigDTO = {
    demoMode: config.demoMode,
    autoVerify: config.autoVerify,
    autoAccept: config.demoAutoAccept,
    callFallbackSeconds: config.callFallbackSeconds,
    integrations: {
      whatsapp: whatsappEnabled() ? "live" : "key not set",
      voiceCall: voiceCallEnabled() ? "live" : "key not set",
      sarvam: config.sarvamApiKey ? "live" : "key not set",
    },
  };
  res.json(body);
});
