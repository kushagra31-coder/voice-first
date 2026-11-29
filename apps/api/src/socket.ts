import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import type { ActivityDTO, ClientToServerEvents, DonorAlertDTO, RequestDTO, ServerToClientEvents } from "@app/shared";
import { config } from "./config";

let io: Server<ClientToServerEvents, ServerToClientEvents> | null = null;

// Only well-formed rooms may be joined (CONTRACT §7): request:<ObjectId>,
// alert:<ObjectId>, hospital:<slug>.
const ROOM_RE = /^(request|alert):[a-f0-9]{24}$|^hospital:[a-z0-9-]+$/;

export function initSocket(server: HttpServer) {
  io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
    cors: { origin: config.corsOrigins },
  });
  io.on("connection", (socket) => {
    socket.on("subscribe", (p) => {
      if (typeof p?.room === "string" && ROOM_RE.test(p.room)) {
        void socket.join(p.room);
      }
    });
    socket.on("unsubscribe", (p) => {
      if (typeof p?.room === "string") {
        void socket.leave(p.room);
      }
    });
  });
  return io;
}

export function getIo() {
  return io;
}

// Emit helpers — called by services after every DB write (CONTRACT §7).
// Clients never patch partial data; they replace with the full snapshot.

export function emitRequestUpdated(dto: RequestDTO): void {
  io?.to([`request:${dto.id}`, `hospital:${dto.hospital.slug}`]).emit("request:updated", dto);
}

export function emitAlertUpdated(dto: DonorAlertDTO): void {
  io?.to(`alert:${dto.id}`).emit("alert:updated", dto);
}

export function emitActivity(dto: ActivityDTO, hospitalSlug: string): void {
  const rooms = [`hospital:${hospitalSlug}`];
  if (dto.requestId) rooms.push(`request:${dto.requestId}`);
  io?.to(rooms).emit("activity:new", dto);
}
