import http from "node:http";
import request from "supertest";
import { io as ioClient, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { config } from "../src/config";
import { resetAndSeed } from "../src/seed/run";
import { initSocket } from "../src/socket";
import { startTestDb, stopTestDb } from "./helpers/db";

const BODY = {
  hospitalSlug: "my-hospital",
  bloodGroup: "O-",
  units: 2,
  component: "whole_blood",
  slipId: "4821",
  transcript: "test",
  language: "hi",
  attendantPhone: null,
  location: null,
  demoMode: true,
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let server: http.Server;
let baseUrl: string;
const clients: Socket[] = [];

async function connectAndSubscribe(room: string): Promise<Socket> {
  const socket = ioClient(baseUrl, { transports: ["websocket"] });
  clients.push(socket);
  await new Promise<void>((resolve, reject) => {
    socket.on("connect", () => resolve());
    socket.on("connect_error", reject);
  });
  socket.emit("subscribe", { room });
  await sleep(200); // let the join land before acting
  return socket;
}

function waitEvent<T>(socket: Socket, event: string, timeoutMs = 2500): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timed out waiting for ${event}`)), timeoutMs);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

describe("socket.io live updates (B08)", () => {
  beforeAll(async () => {
    await startTestDb();
    await resetAndSeed();
    config.autoVerify = true;
    config.callFallbackSeconds = 3600;

    const app = createApp();
    server = http.createServer(app);
    initSocket(server);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const addr = server.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    for (const c of clients) c.disconnect();
    server.close();
    config.callFallbackSeconds = 45;
    await stopTestDb();
  });

  it("hospital room receives request:updated when a request is created", async () => {
    const socket = await connectAndSubscribe("hospital:my-hospital");
    const eventPromise = waitEvent<{ hospital: { slug: string }; status: string }>(
      socket,
      "request:updated",
    );
    await request(createApp()).post("/api/requests").send({ ...BODY, slipId: "1001" });
    const dto = await eventPromise;
    expect(dto.hospital.slug).toBe("my-hospital");
    expect(dto.status).toBe("alerting");
  });

  it("alert room receives alert:updated when the donor responds", async () => {
    const created = await request(createApp()).post("/api/requests").send({ ...BODY, slipId: "1002" });
    const alertId = created.body.alerts[0].id as string;
    const socket = await connectAndSubscribe(`alert:${alertId}`);
    const eventPromise = waitEvent<{ id: string; status: string }>(socket, "alert:updated");
    await request(createApp()).post(`/api/alerts/${alertId}/respond`).send({ response: "yes" });
    const dto = await eventPromise;
    expect(dto.id).toBe(alertId);
    expect(dto.status).toBe("accepted");
  });

  it("hospital room receives activity:new events", async () => {
    const socket = await connectAndSubscribe("hospital:my-hospital");
    const eventPromise = waitEvent<{ type: string; message: string }>(socket, "activity:new");
    await request(createApp()).post("/api/requests").send({ ...BODY, slipId: "1003" });
    const dto = await eventPromise;
    expect(dto.type).toBeDefined();
    expect(dto.message.length).toBeGreaterThan(0);
  });

  it("subscribing to a bogus room does not crash the connection", async () => {
    const socket = await connectAndSubscribe("evil");
    await sleep(200);
    expect(socket.connected).toBe(true);
    const health = await request(createApp()).get("/api/health");
    expect(health.status).toBe(200);
  });
});
