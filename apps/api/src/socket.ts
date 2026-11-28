import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import type { ActivityDTO, ClientToServerEvents, DonorAlertDTO, RequestDTO, ServerToClientEvents } from "@app/shared";
import { config } from "./config";

let io: Server<ClientToServerEvents, ServerToClientEvents> | null = null;

export function initSocket(server: HttpServer) {
  io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
    cors: { origin: config.corsOrigins },
  });
  io.on("connection", (_socket) => {
    // TODO(B08): handle "subscribe" / "unsubscribe" (see docs/tasks/backend/B08-socket.md)
  });
  return io;
}

export function getIo() {
  return io;
}

// Emit helpers — called by services after every DB write. Stubs until B08 implements them.
// Keep these names and signatures.

export function emitRequestUpdated(_dto: RequestDTO): void {
  // TODO(B08)
}

export function emitAlertUpdated(_dto: DonorAlertDTO): void {
  // TODO(B08)
}

export function emitActivity(_dto: ActivityDTO, _hospitalSlug: string): void {
  // TODO(B08)
}
