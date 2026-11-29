import { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";
import { BLOOD_GROUPS, LANGUAGES } from "@app/shared";
import { PointSchema } from "./point";

const DonorSchema = new Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true, unique: true },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true, index: true },
    location: { type: PointSchema, required: true },
    lastDonatedAt: { type: Date, default: null },
    language: { type: String, enum: LANGUAGES, default: "hi" },
    declinedUntil: { type: Date, default: null },
    activeRequestId: { type: Schema.Types.ObjectId, ref: "BloodRequest", default: null },
    joinedVia: { type: String, enum: ["seed", "join"], default: "seed" },
  },
  { timestamps: true },
);

DonorSchema.index({ location: "2dsphere" });

export type DonorAttrs = InferSchemaType<typeof DonorSchema>;
export type DonorDoc = HydratedDocument<DonorAttrs>;
export const Donor = model("Donor", DonorSchema);
