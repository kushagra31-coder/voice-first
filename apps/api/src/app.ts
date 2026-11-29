import cors from "cors";
import express from "express";
import { config } from "./config";
import { errorHandler, notFoundHandler } from "./lib/errors";
import { activityRouter } from "./routes/activity";
import { alertsRouter } from "./routes/alerts";
import { configRouter } from "./routes/config";
import { demoRouter } from "./routes/demo";
import { donorsRouter } from "./routes/donors";
import { healthRouter } from "./routes/health";
import { hospitalsRouter } from "./routes/hospitals";
import { requestsRouter } from "./routes/requests";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ origin: config.corsOrigins }));
  app.use(express.json({ limit: "100kb" }));

  app.use("/api/health", healthRouter);
  app.use("/api/config", configRouter);
  app.use("/api/hospitals", hospitalsRouter);
  app.use("/api/donors", donorsRouter);
  app.use("/api/requests", requestsRouter);
  app.use("/api/alerts", alertsRouter);
  app.use("/api/activity", activityRouter);
  app.use("/api/demo", demoRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
