"use client";

import { useEffect, useRef } from "react";

// Read sprite bounds instead of making walkers intercept building clicks or map drags.
export default function WalkerTooltip({ names }: { names: Record<string, string> }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tip = ref.current;
    const map = tip?.parentElement;
    if (!tip || !map) return;
    let timer = 0;
    let x = 0, y = 0;
    const hide = () => {
      clearTimeout(timer);
      timer = 0;
      tip.hidden = true;
    };
    const check = () => {
      timer = 0;
      for (const sprite of map.querySelectorAll<HTMLElement>("[data-walker]")) {
        const key = sprite.dataset.walker!;
        const label = names[key];
        if (!label || sprite.parentElement?.style.opacity === "0") continue;
        const rect = sprite.getBoundingClientRect();
        // Torver's sheet includes empty rows above and below the hammer swing.
        const top = rect.top + rect.height * (key === "torver" ? 0.33 : 0.08);
        const bottom = key === "torver" ? rect.top + rect.height * 0.66 : rect.bottom;
        if (!rect.width || x < rect.left - 3 || x > rect.right + 3 || y < top - 3 || y > bottom + 3) continue;
        const bounds = map.getBoundingClientRect();
        tip.textContent = label;
        tip.hidden = false;
        const left = rect.left - bounds.left + (rect.width - tip.offsetWidth) / 2;
        tip.style.left = Math.max(4, Math.min(left, bounds.width - tip.offsetWidth - 4)) + "px";
        const above = top - bounds.top - tip.offsetHeight - 6;
        tip.style.top = (above < 0 ? bottom - bounds.top + 6 : above) + "px";
        // Keep tracking moving walkers even when the mouse is stationary.
        timer = window.setTimeout(check, 50);
        return;
      }
      hide();
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || event.buttons) return hide();
      x = event.clientX;
      y = event.clientY;
      if (!timer) timer = window.setTimeout(check, 16);
    };
    map.addEventListener("pointermove", move);
    map.addEventListener("pointerleave", hide);
    map.addEventListener("pointerdown", hide);
    return () => {
      hide();
      map.removeEventListener("pointermove", move);
      map.removeEventListener("pointerleave", hide);
      map.removeEventListener("pointerdown", hide);
    };
  }, [names]);

  return <div hidden ref={ref} role="tooltip"
    className="pointer-events-none absolute z-50 whitespace-nowrap rounded-sm border border-[#c8a84b]/60 bg-[#17110c]/95 px-1.5 py-0.5 text-[9px] text-[#f0dfbb] shadow-md"
    style={{ fontFamily: "var(--font-cinzel), Georgia, serif" }} />;
}
