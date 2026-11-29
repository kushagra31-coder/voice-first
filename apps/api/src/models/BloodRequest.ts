import { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";
import {
  BLOOD_GROUPS,
  COMPONENTS,
  LANGUAGES,
  LOCATION_CHECKS,
  REQUEST_STATUSES,
  VERIFICATIONS,
} from "@app/shared";

const FunnelSchema = new Schema(
  {
    groupInCity: { type: Number, default: 0 },
    within5km: { type: Number, default: 0 },
    eligible: { type: Number, default: 0 },
    alerted: { type: Number, default: 0 },
  },
  { _id: false },
);

const BloodRequestSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    hospitalId: { type: Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
    units: { type: Number, min: 1, max: 6, required: true },
    component: { type: String, enum: COMPONENTS, required: true },
    slipId: { type: String, required: true, match: /^\d{4,6}$/ },
    transcript: { type: String, default: "" },
    language: { type: String, enum: LANGUAGES, default: "hi" },
    attendantPhone: { type: String, default: null },
    status: { type: String, enum: REQUEST_STATUSES, default: "pending_verification" },
    verification: { type: String, enum: VERIFICATIONS, default: "pending" },
    locationCheck: { type: String, enum: LOCATION_CHECKS, required: true },
    funnel: { type: FunnelSchema, default: () => ({}) },
    confirmedCount: { type: Number, default: 0 },
    closedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

BloodRequestSchema.index({ hospitalId: 1, slipId: 1, status: 1 });

export type BloodRequestAttrs = InferSchemaType<typeof BloodRequestSchema>;
export type BloodRequestDoc = HydratedDocument<BloodRequestAttrs>;
export const BloodRequest = model("BloodRequest", BloodRequestSchema);
