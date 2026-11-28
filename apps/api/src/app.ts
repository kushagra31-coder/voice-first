import cors from "cors";
import express from "express";
import { config } from "./config";
import { errorHandler, notFoundHandler } from "./lib/errors";
import { healthRouter } from "./routes/health";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ origin: config.corsOrigins }));
  app.use(express.json({ limit: "100kb" }));

  app.use("/api/health", healthRouter);
  // --- Mount new routers here (one line each), ABOVE the 404 handler ---

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
