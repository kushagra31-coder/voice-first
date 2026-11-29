import type { Types } from "mongoose";
import type { StatsDTO } from "@app/shared";
import { Alert } from "../models/Alert";
import { BloodRequest } from "../models/BloodRequest";

/** Console stats for one hospital (CONTRACT §3 StatsDTO). */
export async function getHospitalStats(hospitalId: Types.ObjectId): Promise<StatsDTO> {
  const open = ["pending_verification", "alerting", "fulfilled"];
  const reqIds = (await BloodRequest.find({ hospitalId }, { _id: 1 })).map((r) => r._id);
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);

  const [openRequests, pendingVerification, donorsOnTheWay, unitsCollectedToday] = await Promise.all([
    BloodRequest.countDocuments({ hospitalId, status: { $in: open } }),
    BloodRequest.countDocuments({ hospitalId, status: "pending_verification" }),
    Alert.countDocuments({ requestId: { $in: reqIds }, status: "accepted", progress: "none" }),
    Alert.countDocuments({ requestId: { $in: reqIds }, progress: "donated", updatedAt: { $gte: midnight } }),
  ]);

  return { openRequests, pendingVerification, donorsOnTheWay, unitsCollectedToday };
}
