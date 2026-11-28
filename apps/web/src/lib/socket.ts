import { io, type Socket } from "socket.io-client";
import type {
  ActivityDTO,
  ClientToServerEvents,
  DonorAlertDTO,
  RequestDTO,
  ServerToClientEvents,
  SocketRoom,
} from "@app/shared";

export type RoomHandlers = {
  onRequestUpdated?: (r: RequestDTO) => void;
  onAlertUpdated?: (a: DonorAlertDTO) => void;
  onActivity?: (a: ActivityDTO) => void;
};

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const sockets = new Map<string, TypedSocket>();

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, "");
}

export function getSocket(baseUrl: string): TypedSocket {
  const key = normalizeBaseUrl(baseUrl);
  let socket = sockets.get(key);
  if (!socket) {
    socket = io(key, { transports: ["websocket", "polling"] });
    sockets.set(key, socket);
  }
  return socket;
}

function parseRoom(room: SocketRoom): { kind: "request" | "hospital" | "alert"; target: string } {
  const idx = room.indexOf(":");
  const kind = room.slice(0, idx) as "request" | "hospital" | "alert";
  const target = room.slice(idx + 1);
  return { kind, target };
}

export function subscribeRoom(baseUrl: string, room: SocketRoom, handlers: RoomHandlers): () => void {
  const socket = getSocket(baseUrl);
  const { kind, target } = parseRoom(room);

  const emitSubscribe = () => {
    socket.emit("subscribe", { room });
  };

  emitSubscribe();
  socket.on("connect", emitSubscribe);

  let requestListener: ((dto: RequestDTO) => void) | undefined;
  if (handlers.onRequestUpdated) {
    const cb = handlers.onRequestUpdated;
    requestListener = (dto: RequestDTO) => {
      if (kind === "request" && dto.id === target) {
        cb(dto);
      } else if (kind === "hospital" && dto.hospital.slug === target) {
        cb(dto);
      }
    };
    socket.on("request:updated", requestListener);
  }

  let alertListener: ((dto: DonorAlertDTO) => void) | undefined;
  if (handlers.onAlertUpdated) {
    const cb = handlers.onAlertUpdated;
    alertListener = (dto: DonorAlertDTO) => {
      if (kind === "alert" && dto.id === target) {
        cb(dto);
      }
    };
    socket.on("alert:updated", alertListener);
  }

  let activityListener: ((dto: ActivityDTO) => void) | undefined;
  if (handlers.onActivity) {
    const cb = handlers.onActivity;
    activityListener = (dto: ActivityDTO) => {
      if (kind === "hospital") {
        cb(dto);
      } else if (kind === "request" && dto.requestId === target) {
        cb(dto);
      }
    };
    socket.on("activity:new", activityListener);
  }

  return () => {
    socket.off("connect", emitSubscribe);
    if (requestListener) socket.off("request:updated", requestListener);
    if (alertListener) socket.off("alert:updated", alertListener);
    if (activityListener) socket.off("activity:new", activityListener);
    socket.emit("unsubscribe", { room });
  };
}
