import { EventEmitter } from "events";

// Singleton emitter — shared across all API route invocations in dev/prod
const globalForSse = globalThis as unknown as { sseEmitter: EventEmitter };

export const sseEmitter =
  globalForSse.sseEmitter ?? new EventEmitter().setMaxListeners(100);

if (process.env.NODE_ENV !== "production") {
  globalForSse.sseEmitter = sseEmitter;
}

export function emitCityUpdate() {
  sseEmitter.emit("city-update");
}

export function emitPortraitUpdate() {
  sseEmitter.emit("portrait-update");
}
