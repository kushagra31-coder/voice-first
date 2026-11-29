import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { config } from "../src/config";

describe("config endpoint (B10)", () => {
  afterAll(() => {
    config.whatsappToken = "";
    config.whatsappPhoneNumberId = "";
  });

  it("reports every integration as 'key not set' with no env keys", async () => {
    config.whatsappToken = "";
    config.whatsappPhoneNumberId = "";
    config.exotelSid = "";
    config.exotelToken = "";
    config.sarvamApiKey = "";
    const res = await request(createApp()).get("/api/config");
    expect(res.status).toBe(200);
    expect(res.body.demoMode).toBe(true);
    expect(res.body.integrations).toEqual({
      whatsapp: "key not set",
      voiceCall: "key not set",
      sarvam: "key not set",
    });
  });

  it("reports 'live' when keys are set but never leaks the key value", async () => {
    config.whatsappToken = "SECRET123";
    config.whatsappPhoneNumberId = "12345";
    const res = await request(createApp()).get("/api/config");
    expect(res.status).toBe(200);
    expect(res.body.integrations.whatsapp).toBe("live");
    expect(JSON.stringify(res.body)).not.toContain("SECRET123");
  });
});
