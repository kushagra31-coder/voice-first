import { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";
import { ALERT_STATUSES, DONOR_PROGRESS } from "@app/shared";

const AlertSchema = new Schema(
  {
    requestId: { type: Schema.Types.ObjectId, ref: "BloodRequest", required: true, index: true },
    donorId: { type: Schema.Types.ObjectId, ref: "Donor", required: true, index: true },
    channel: { type: String, enum: ["whatsapp"], default: "whatsapp" },
    status: { type: String, enum: ALERT_STATUSES, default: "sent" },
    progress: { type: String, enum: DONOR_PROGRESS, default: "none" },
    distanceKm: { type: Number, required: true },
    etaMinutes: { type: Number, required: true },
    callPlacedAt: { type: Date, default: null },
    respondedAt: { type: Date, default: null },
    simulated: { type: Boolean, default: true },
  },
  { timestamps: true },
);

AlertSchema.index({ requestId: 1, donorId: 1 }, { unique: true });

export type AlertAttrs = InferSchemaType<typeof AlertSchema>;
export type AlertDoc = HydratedDocument<AlertAttrs>;
export const Alert = model("Alert", AlertSchema);
