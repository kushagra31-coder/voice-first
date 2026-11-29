import { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";
import { BLOOD_GROUPS } from "@app/shared";
import { PointSchema } from "./point";

const BackupContactSchema = new Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
  },
  { _id: false },
);

const HospitalSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    city: { type: String, required: true },
    address: { type: String, required: true },
    location: { type: PointSchema, required: true },
    bloodBankPhone: { type: String, default: "" },
    backupContacts: { type: [BackupContactSchema], default: () => [] },
  },
  { timestamps: true },
);

HospitalSchema.index({ location: "2dsphere" });

export type HospitalAttrs = InferSchemaType<typeof HospitalSchema>;
export type HospitalDoc = HydratedDocument<HospitalAttrs>;
export const Hospital = model("Hospital", HospitalSchema);
