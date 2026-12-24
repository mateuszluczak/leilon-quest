"use client";

import { useEffect, useRef } from "react";

// Safe water on a 900px preview. Leave room for the wharf, boats' berths
// and island cliffs so the crests can drift without crossing the shore.
const bay = `M0 148 L37 119 L37 104 L73 104 L87 122 L78 156 L25 194
  L24 228 L52 259 L133 275 L169 261 L211 285 L236 281 L280 313
  L302 304 L304 339 L351 365 L353 394 L394 414 L403 404
  L449 439 L464 459 L437 470 L446 492 L473 493 L503 525
  L502 555 L537 591 L582 608 L644 590 L695 591 L744 569
  L774 548 L795 572 L775 617 H0 Z
  M31 359 Q32 311 111 319 Q181 317 173 368 Q144 421 72 399 Q30 390 31 359 Z
  M139 473 Q148 414 213 415 Q299 417 305 477 L288 504 L250 523 L179 516 L142 495 Z
  M277 496 L327 496 L361 520 L350 579 L282 615 L226 597 L229 544 L277 529 Z
  M391 553 L439 526 L490 532 L509 576 L461 602 L388 598 Z`;

export default function BayWaves() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const water = new Path2D(bay);
    const waves: { x: number; y: number; size: number; phase: number; speed: number }[] = [];
    for (let y = 100; y < 617; y += 14) {
      for (let x = 0; x < 800; x += 30) {
        const cx = x + Math.random() * 30;
        const cy = y + Math.random() * 14;
        const size = 3 + Math.random() * 7;
        if (![cx - size - 2, cx, cx + size + 2].every(px =>
          ctx.isPointInPath(water, px, cy - 4, "evenodd") && ctx.isPointInPath(water, px, cy + 4, "evenodd"))) continue;
        waves.push({ x: cx, y: cy, size,
          phase: Math.random() * Math.PI * 2, speed: 0.8 + Math.random() * 0.65 });
      }
    }

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let request = 0;
    let last = -Infinity;
    function draw(now: number) {
      request = requestAnimationFrame(draw);
      if (!ctx || now - last < 60) return;
      last = now;
      ctx.setTransform(2, 0, 0, 2, 0, -180);
      ctx.clearRect(0, 90, 800, 527);
      for (const w of waves) {
        const t = now * 0.001 * w.speed + w.phase;
        const fade = (1 + Math.cos(t)) / 2;
        if (fade < 0.25) continue;
        const x = w.x + 1.5 * Math.sin(t);
        const y = w.y - 2.7 * Math.sin(t);
        const r = w.size * fade;
        ctx.globalAlpha = 0.32 * fade * fade;
        ctx.fillStyle = "#122e36";
        ctx.beginPath();
        ctx.ellipse(x, y + 0.7, r, 0.65, -0.07, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#a3c6c4";
        ctx.beginPath();
        ctx.moveTo(x - r, y + 0.7);
        ctx.quadraticCurveTo(x, y - 1.6, x + r, y - 0.5);
        ctx.quadraticCurveTo(x, y + 0.2, x - r, y + 0.7);
        ctx.fill();
      }
    }

    function sync() {
      cancelAnimationFrame(request);
      if (!motion.matches && !document.hidden) request = requestAnimationFrame(draw);
    }
    sync();
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      cancelAnimationFrame(request);
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" width={1600} height={1054}
    className="pointer-events-none absolute left-0 motion-reduce:hidden"
    style={{ top: "10%", width: "88.889%" }} />;
}
