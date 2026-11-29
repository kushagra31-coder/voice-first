import type { Types } from "mongoose";
import type { ActivityType } from "@app/shared";
import { Activity, type ActivityDoc } from "../models/Activity";
import { Hospital } from "../models/Hospital";
import { emitActivity } from "../socket";
import { toActivityDTO } from "./dto";

/** Write an activity row and push it to the console/request rooms (CONTRACT §7). */
export async function logActivity(input: {
  hospitalId: Types.ObjectId;
  requestId?: Types.ObjectId | null;
  type: ActivityType;
  message: string;
  meta?: Record<string, unknown>;
}): Promise<ActivityDoc> {
  const doc = await Activity.create({
    hospitalId: input.hospitalId,
    requestId: input.requestId ?? null,
    type: input.type,
    message: input.message,
    meta: input.meta ?? {},
  });
  const dto = await toActivityDTO(doc);
  const hospital = await Hospital.findById(input.hospitalId);
  if (hospital) emitActivity(dto, hospital.slug);
  return doc;
}
