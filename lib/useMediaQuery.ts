"use client";

import { useEffect, useState } from "react";

/**
 * SSR-safe media-query hook. On the server (and the first hydration tick) it
 * returns `false` so the rendered HTML matches and the page doesn't flash.
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia(query);
    const apply = () => setMatches(mql.matches);
    apply();
    mql.addEventListener("change", apply);
    return () => mql.removeEventListener("change", apply);
  }, [query]);

  return matches;
}

export function useIsMobile(): boolean {
  return useMediaQuery("(max-width: 767px)");
}

// Use the short side so the phone keeps its memory budget after rotation.
export function isTouchPhone() {
  return window.matchMedia("(pointer: coarse) and (max-width: 767px), (pointer: coarse) and (max-height: 540px)").matches;
}
