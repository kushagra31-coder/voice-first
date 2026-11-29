import { Schema } from "mongoose";

/** GeoJSON Point sub-schema ([lng, lat]). Shared by Hospital and Donor. */
export const PointSchema = new Schema(
  {
    type: { type: String, enum: ["Point"], required: true, default: "Point" },
    coordinates: { type: [Number], required: true }, // [lng, lat]
  },
  { _id: false },
);
