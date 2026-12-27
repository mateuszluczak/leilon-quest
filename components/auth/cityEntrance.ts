import { preloadCity } from "../map/preloadCity";
import type { AudioScene } from "@/lib/city-audio";
import styles from "./cityEntrance.module.css";

// The login route unmounts before the city paints. Keep only a noninteractive,
// masked copy of the screen over the route change.
export function coverCityEntrance(screen: HTMLElement) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const cover = document.createElement("div");
  cover.className = styles.cover;
  cover.setAttribute("aria-hidden", "true");
  const copy = screen.cloneNode(true) as HTMLElement;
  copy.inert = true;
  const input = copy.querySelector("input");
  if (input) {
    input.removeAttribute("id");
    input.removeAttribute("autofocus");
    input.removeAttribute("value");
    input.type = "password";
    input.value = "";
    input.placeholder = "••••••••";
  }
  copy.querySelector(".password-visibility")?.remove();
  const submit = copy.querySelector("button[type=submit]");
  if (submit) submit.textContent = document.documentElement.lang === "pl" ? "Wczytywanie miasta…" : "Loading city…";

  for (const side of ["left", "right"]) {
    const panel = document.createElement("div");
    panel.className = styles.panel + " " + styles[side];
    panel.append(copy.cloneNode(true));
    cover.append(panel);
  }
  document.body.append(cover);
  // Never leave an error page or interrupted navigation covered.
  window.setTimeout(() => cover.remove(), 8000);
}

export function revealCity(city: HTMLElement, ready: () => void, assets:string[], scene:AudioScene, track:string|null) {
  const cover = document.querySelector<HTMLElement>("." + styles.cover);


  let cancelled = false;
  const open = () => {
    if (cancelled) return;
    window.clearTimeout(fallback);
    ready();
    if (!cover?.isConnected || cover.classList.contains(styles.opening)) return;
    cover.addEventListener("animationend", () => cover.remove(), { once: true });
    cover.classList.add(styles.opening);
  };

  // The mobile layout swaps the map for the buildings list on mount.
  const frame = requestAnimationFrame(() => {
    void preloadCity(city,assets,scene,track,()=>cancelled).then(open,open);
  });
  const fallback = window.setTimeout(open, 20000);
  return () => {
    cancelled = true;
    cancelAnimationFrame(frame);
    window.clearTimeout(fallback);
  };
}
