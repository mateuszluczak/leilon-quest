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
  cover.addEventListener("animationend", event => {
    if ((event.target as Element).classList.contains(styles.panel)) cover.remove();
  });
  document.body.append(cover);
  cover.classList.add(styles.opening);
  // Never leave an error page or interrupted navigation covered.
  window.setTimeout(() => cover.remove(), 8000);
}

export function revealCity(city: HTMLElement, ready: () => void, assets:string[], scene:AudioScene, track:string|null) {
  let cancelled = false;
  const finish = () => {
    if (cancelled) return;
    window.clearTimeout(fallback);
    ready();
  };

  // The mobile layout swaps the map for the buildings list on mount.
  const frame = requestAnimationFrame(() => {
    void preloadCity(city,assets,scene,track,()=>cancelled).then(finish,finish);
  });
  const fallback = window.setTimeout(finish, 20000);
  return () => {
    cancelled = true;
    cancelAnimationFrame(frame);
    window.clearTimeout(fallback);
  };
}
