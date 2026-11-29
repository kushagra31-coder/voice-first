import { Schema, model, type InferSchemaType, type HydratedDocument } from "mongoose";
import { BLOOD_GROUPS } from "@app/shared";
import { PointSchema } from "./point";

const HospitalSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    city: { type: String, required: true },
    address: { type: String, required: true },
    location: { type: PointSchema, required: true },
    bloodBankPhone: { type: String, default: "" },
    backupContacts: [
      {
        _id: false,
        name: String,
        phone: String,
        bloodGroup: { type: String, enum: BLOOD_GROUPS },
      },
    ],
  },
  { timestamps: true },
);
HospitalSchema.index({ location: "2dsphere" });

export type HospitalAttrs = InferSchemaType<typeof HospitalSchema>;
export type HospitalDoc = HydratedDocument<HospitalAttrs>;
export const Hospital = model("Hospital", HospitalSchema);
