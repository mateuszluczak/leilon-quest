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
  if (submit) submit.textContent = "Entering Leilon…";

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

export function revealCity(city: HTMLElement) {
  const cover = document.querySelector<HTMLElement>("." + styles.cover);
  if (!cover) return;

  let cancelled = false;
  const open = () => {
    if (cancelled || !cover.isConnected || cover.classList.contains(styles.opening)) return;
    cover.addEventListener("animationend", () => cover.remove(), { once: true });
    cover.classList.add(styles.opening);
  };

  // The mobile layout swaps the map for the buildings list on mount.
  const frame = requestAnimationFrame(() => {
    const images = Array.from(city.querySelectorAll<HTMLImageElement>("img:not([loading=lazy])"));
    void Promise.allSettled(images.map(image => image.decode())).then(open);
  });
  const fallback = window.setTimeout(open, 2200);
  return () => {
    cancelled = true;
    cancelAnimationFrame(frame);
    window.clearTimeout(fallback);
  };
}
