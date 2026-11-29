import { Schema } from "mongoose";

/** Shared GeoJSON Point sub-schema (`[lng, lat]` order). */
export const PointSchema = new Schema(
  {
    type: { type: String, enum: ["Point"], required: true, default: "Point" },
    coordinates: { type: [Number], required: true },
  },
  { _id: false },
);
