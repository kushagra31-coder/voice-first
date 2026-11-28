import { Router } from "express";
import type { HealthDTO } from "@app/shared";
import { isDbUp } from "../db";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  const up = isDbUp();
  const body: HealthDTO = { ok: up, db: up ? "up" : "down" };
  res.status(up ? 200 : 503).json(body);
});
