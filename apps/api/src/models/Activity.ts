import { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";
import { ACTIVITY_TYPES } from "@app/shared";

const ActivitySchema = new Schema(
  {
    hospitalId: { type: Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },
    requestId: { type: Schema.Types.ObjectId, ref: "BloodRequest", default: null, index: true },
    type: { type: String, enum: ACTIVITY_TYPES, required: true },
    message: { type: String, required: true },
    meta: { type: Schema.Types.Mixed, default: () => ({}) },
  },
  { timestamps: true },
);

export type ActivityAttrs = InferSchemaType<typeof ActivitySchema>;
export type ActivityDoc = HydratedDocument<ActivityAttrs>;
export const Activity = model("Activity", ActivitySchema);
