# B08 — Socket.io rooms + emits

**Branch:** `feat/B08-socket` · **Depends on:** B07

## Goal
Make live updates work exactly as `docs/CONTRACT.md` §7. Until now, `emitRequestUpdated`, `emitAlertUpdated` and `emitActivity` in `src/socket.ts` were stubs. Implement them and the subscribe handlers.

## Files you may create/edit
- `apps/api/src/socket.ts`
- `apps/api/tests/socket.test.ts`

## Implementation
```ts
import { Server } from "socket.io";
let io: Server | null = null;

const ROOM_RE = /^(request|alert):[a-f0-9]{24}$|^hospital:[a-z0-9-]+$/;

export function initSocket(server: http.Server) {
  io = new Server(server, { cors: { origin: config.corsOrigins } });
  io.on("connection", (socket) => {
    socket.on("subscribe", (p: { room?: string }) => {
      if (typeof p?.room === "string" && ROOM_RE.test(p.room)) socket.join(p.room);
    });
    socket.on("unsubscribe", (p: { room?: string }) => {
      if (typeof p?.room === "string") socket.leave(p.room);
    });
  });
  return io;
}

export function emitRequestUpdated(dto: RequestDTO) {
  io?.to([`request:${dto.id}`, `hospital:${dto.hospital.slug}`]).emit("request:updated", dto);
}
export function emitAlertUpdated(dto: DonorAlertDTO) {
  io?.to(`alert:${dto.id}`).emit("alert:updated", dto);
}
export function emitActivity(dto: ActivityDTO, hospitalSlug: string) {
  const rooms = [`hospital:${hospitalSlug}`];
  if (dto.requestId) rooms.push(`request:${dto.requestId}`);
  io?.to(rooms).emit("activity:new", dto);
}
```
Keep the existing function names and signatures — B06/B07 already call them.

Also check every place that changes a request or alert (B06, B07) emits after the DB write. If one is missing, **list it in your PR** — don't edit those files unless it's a one-line emit call.

## Test (`tests/socket.test.ts`)
Start the real HTTP server on a random port with the test DB, connect with `socket.io-client`.
1. Client subscribes to `hospital:my-hospital`; create a request via REST → client receives `request:updated` with `hospital.slug === "my-hospital"` within 2 s.
2. Client subscribes to `alert:<id>`; respond yes via REST → client receives `alert:updated` with `status: "accepted"`.
3. Client subscribed to `hospital:my-hospital` receives `activity:new` events.
4. `subscribe` with `{ room: "evil" }` → no crash, nothing joined.

## Verify
```bash
npm run typecheck -w apps/api && npm test -w apps/api
```
Manual check: open `http://localhost:3000/dev` (Adarsh's harness) → subscribe to `hospital:my-hospital` → create a request with curl → event appears.

## PR
Title `[B08] Socket.io live updates`.
