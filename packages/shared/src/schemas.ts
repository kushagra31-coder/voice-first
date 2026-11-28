import { z } from "zod";
import { BLOOD_GROUPS, COMPONENTS, LANGUAGES, LAST_DONATED } from "./enums";

/** Indian mobile in E.164: +91 followed by 10 digits starting 6–9. */
export const PhoneSchema = z.string().regex(/^\+91[6-9]\d{9}$/, "Phone must look like +91XXXXXXXXXX");

export const LatLngSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const SlipIdSchema = z.string().regex(/^\d{4,6}$/, "Slip number must be 4-6 digits");

export const CreateRequestBodySchema = z.object({
  hospitalSlug: z.string().min(1),
  bloodGroup: z.enum(BLOOD_GROUPS),
  units: z.number().int().min(1).max(6),
  component: z.enum(COMPONENTS),
  slipId: SlipIdSchema,
  transcript: z.string().max(2000).default(""),
  language: z.enum(LANGUAGES).default("hi"),
  attendantPhone: PhoneSchema.nullable().default(null),
  location: LatLngSchema.nullable().default(null),
  demoMode: z.boolean().default(false),
});
/** What the client sends (defaults optional). */
export type CreateRequestBody = z.input<typeof CreateRequestBodySchema>;
/** What the server has after parsing (defaults applied). */
export type CreateRequestInput = z.output<typeof CreateRequestBodySchema>;

export const JoinDonorBodySchema = z.object({
  name: z.string().trim().min(2).max(60),
  phone: PhoneSchema,
  bloodGroup: z.enum(BLOOD_GROUPS),
  lastDonated: z.enum(LAST_DONATED),
  location: LatLngSchema,
  language: z.enum(LANGUAGES).default("hi"),
});
export type JoinDonorBody = z.input<typeof JoinDonorBodySchema>;

export const RespondBodySchema = z.object({ response: z.enum(["yes", "no"]) });
export type RespondBody = z.infer<typeof RespondBodySchema>;

export const ProgressBodySchema = z.object({ progress: z.enum(["arrived", "donated"]) });
export type ProgressBody = z.infer<typeof ProgressBodySchema>;

export const AttendantPhoneBodySchema = z.object({ attendantPhone: PhoneSchema });
export type AttendantPhoneBody = z.infer<typeof AttendantPhoneBodySchema>;
