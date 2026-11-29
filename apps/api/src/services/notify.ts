import { config } from "../config";
import type { DonorDoc } from "../models/Donor";

// Notification providers (B07). Real sending is out of scope for the
// prototype: everything is simulated and logged, keys or no keys, so the API
// always starts and behaves the same with zero config.

export function whatsappEnabled(): boolean {
  return Boolean(config.whatsappToken && config.whatsappPhoneNumberId);
}

export function voiceCallEnabled(): boolean {
  return Boolean(config.exotelSid && config.exotelToken);
}

export async function sendWhatsAppAlert(
  donor: DonorDoc,
  text: string,
): Promise<{ simulated: boolean }> {
  console.log(
    `[whatsapp:${whatsappEnabled() ? "live-not-implemented" : "simulated"}] → ${donor.name}: ${text}`,
  );
  return { simulated: true };
}

export async function placeVoiceCall(
  donor: DonorDoc,
  text: string,
): Promise<{ simulated: boolean }> {
  console.log(
    `[voice:${voiceCallEnabled() ? "live-not-implemented" : "simulated"}] → ${donor.name}: ${text}`,
  );
  return { simulated: true };
}
