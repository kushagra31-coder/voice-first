import http from "node:http";
import { createApp } from "./app";
import { config } from "./config";
import { connectDb, disconnectDb } from "./db";
import { seedIfEmpty } from "./seed/run";
import { initSocket } from "./socket";

async function main() {
  await connectDb(config.mongoUrl);
  console.log("[api] connected to MongoDB");

  await seedIfEmpty();

  const server = http.createServer(createApp());
  initSocket(server);
  server.listen(config.port, () => {
    console.log(`[api] listening on http://localhost:${config.port}`);
  });

  const shutdown = async () => {
    console.log("[api] shutting down");
    server.close();
    await disconnectDb();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("[api] failed to start:", err);
  process.exit(1);
});
