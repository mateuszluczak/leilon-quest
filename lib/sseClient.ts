"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

type Listener = () => void;

let es: EventSource | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
const cityListeners = new Set<Listener>();
const portraitListeners = new Set<Listener>();

let portraitVersion = 0;

function connect() {
  if (typeof window === "undefined") return;
  if (es) return;
  es = new EventSource("/api/events");
  es.addEventListener("city-update", (message) => {
    const notice = JSON.parse(message.data);
    if (notice.date) window.dispatchEvent(new CustomEvent("leilon-morning", {detail: notice}));
    for (const fn of cityListeners) fn();
  });
  es.addEventListener("portrait-update", () => {
    portraitVersion += 1;
    for (const fn of portraitListeners) fn();
  });
  es.onerror = () => {
    es?.close();
    es = null;
    if ((cityListeners.size + portraitListeners.size) > 0 && !retryTimer) {
      retryTimer = setTimeout(() => {
        retryTimer = null;
        connect();
      }, 5_000);
    }
  };
}

function disconnect() {
  if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
  es?.close();
  es = null;
}

function subscribeCity(fn: Listener): () => void {
  cityListeners.add(fn);
  connect();
  return () => {
    cityListeners.delete(fn);
    if (cityListeners.size + portraitListeners.size === 0) disconnect();
  };
}

function subscribePortrait(fn: Listener): () => void {
  portraitListeners.add(fn);
  connect();
  return () => {
    portraitListeners.delete(fn);
    if (cityListeners.size + portraitListeners.size === 0) disconnect();
  };
}

/**
 * Subscribe to server-pushed `city-update` events. Reuses a single
 * EventSource across all callers and auto-reconnects on error.
 *
 * The latest `callback` is always invoked — no need to memoise it.
 */
export function useCityUpdate(callback: () => void) {
  const cbRef = useRef(callback);
  useEffect(() => { cbRef.current = callback; }, [callback]);
  useEffect(() => subscribeCity(() => cbRef.current()), []);
}

/**
 * Returns a monotonically increasing counter that bumps every time the
 * server emits `portrait-update`. Append it to portrait image URLs as a
 * cache-buster so overwritten files load immediately.
 */
export function usePortraitVersion(): number {
  return useSyncExternalStore(
    (cb) => subscribePortrait(cb),
    () => portraitVersion,
    () => 0,
  );
}

/** Build a portrait URL that includes the current cache-bust version. */
export function usePortraitUrl(filename: string | null | undefined): string | null {
  const v = usePortraitVersion();
  if (!filename) return null;
  return `/api/portraits/${filename}${v > 0 ? `?v=${v}` : ""}`;
}

