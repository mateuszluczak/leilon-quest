import { EventEmitter } from "events";

// Singleton emitter — shared across all API route invocations in dev/prod
const globalForSse = globalThis as unknown as { sseEmitter: EventEmitter };

export const sseEmitter =
  globalForSse.sseEmitter ?? new EventEmitter().setMaxListeners(100);

globalForSse.sseEmitter = sseEmitter;

export function emitCityUpdate(notice?: import("./morning").MorningNotice) {
  sseEmitter.emit("city-update", notice);
  if (process.env.NEXT_RUNTIME === "nodejs") {
    void import("./gazette-push").then(m => m.publishGazette()).catch(() => console.warn("Gazette push unavailable"));
  }
}

export function emitPortraitUpdate() {
  sseEmitter.emit("portrait-update");
}
