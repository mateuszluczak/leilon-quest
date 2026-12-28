"use client";

import { mapFrame, cancelMapFrame } from "./mapFrames";
import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import type { AudioScene } from "@/lib/city-audio";
import type { Weather } from "@/lib/weather";

type Props = {
  scene: AudioScene;
  nightMode: boolean;
  medium: boolean;
  weather: Exclude<Weather, "clear">;
  viewport: RefObject<HTMLDivElement | null>;
  scale: number;
  offset: { x: number; y: number };
};

const wrap = (value: number, period: number) => value - Math.floor(value / period) * period;

export default function WeatherLayer({ scene, weather, medium, nightMode, viewport, scale, offset }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const camera = useRef({ scale, offset, nightMode });
  const repaint = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    camera.current = { scale, offset, nightMode };
    repaint.current?.();
  }, [scale, offset, nightMode]);

  useEffect(() => {
    const el = canvas.current;
    const container = viewport.current;
    const ctx = el?.getContext("2d");
    if (!el || !container || !ctx) return;

    const snow = weather === "snow";
    const storm = weather === "storm";
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    // Positions repeat in map units, so panning reveals the same precipitation.
    const tile = 1024;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const frameMs = 1000 / (medium ? 15 : 30);
    const count = snow ? 150 : storm ? 295 : 185;
    const particles = Array.from({ length: Math.round(count * (medium ? .55 : 1)) }, () => ({
      x: Math.random() * tile, y: Math.random() * tile,
      depth: .65 + Math.random() * .65, phase: Math.random() * Math.PI * 2,
    }));
    let w = 0, h = 0, ratio = 1, elapsed = 0, last = 0, frame = 0;
    let flashAt = 4 + Math.random() * 5;
    let flashX = Math.random();

    function draw() {
      if (!ctx || !w || !h) return;
      const origin = scene.camera ?? camera.current.offset;
      const zoom = scene.camera?.scale ?? camera.current.scale;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (storm && !motion.matches) {
        const age = elapsed - flashAt;
        if (age >= 0 && age < .5) {
          const glow = ctx.createRadialGradient(w * flashX, 0, 0, w * flashX, 0, Math.max(w, h));
          glow.addColorStop(0, "rgba(214,231,255,.62)");
          glow.addColorStop(1, "rgba(163,193,255,.09)");
          ctx.globalAlpha = Math.exp(-age * 8) * (camera.current.nightMode ? .65 : 1);
          ctx.fillStyle = glow;
          ctx.fillRect(0, 0, w, h);
          ctx.globalAlpha = 1;
        } else if (age >= .5) {
          scene.thunder?.(flashX);
          flashAt = elapsed + 7 + Math.random() * 10;
          flashX = Math.random();
        }
      }

      ctx.translate(origin.x, origin.y);
      ctx.scale(zoom, zoom);
      const left = -origin.x / zoom - 32, top = -origin.y / zoom - 32;
      const right = left + w / zoom + 64, bottom = top + h / zoom + 64;
      // Integrate gust speed, so particles never jump when the wind changes.
      const wind = snow ? 13 : storm ? 580 + 165 * Math.sin(elapsed * 2.6) : 115;
      const drift = storm ? 580 * elapsed + (165 / 2.6) * (1 - Math.cos(elapsed * 2.6)) : wind * elapsed;
      const speed = snow ? 58 : storm ? 940 : 690;
      ctx.strokeStyle = storm ? "rgba(194,219,249,.42)" : "rgba(199,226,250,.50)";
      ctx.fillStyle = "rgba(246,250,255,.84)";
      ctx.lineWidth = Math.max(.85, .65 / zoom);
      ctx.beginPath();
      for (const p of particles) {
        const t = elapsed * p.depth;
        const sway = snow ? 18 * Math.sin(t * 1.4 + p.phase) : 0;
        const x0 = left + wrap(p.x - drift * p.depth + sway - left, tile);
        const y0 = top + wrap(p.y + speed * t - top, tile);
        for (let x = x0; x < right; x += tile) {
          for (let y = y0; y < bottom; y += tile) {
            if (snow) {
              const radius = Math.max(1.7, .62 / zoom) * p.depth;
              ctx.moveTo(x + radius, y);
              ctx.arc(x, y, radius, 0, Math.PI * 2);
            } else {
              const length = (storm ? 18 : 13) * p.depth;
              ctx.moveTo(x, y);
              ctx.lineTo(x - length * wind / speed, y + length);
            }
          }
        }
      }
      if (snow) ctx.fill(); else ctx.stroke();
    }

    function tick(now: number) {
      if (now - last >= frameMs - 1) {
        elapsed += Math.min(now - last, 80) / 1000;
        last = now;
        draw();
      }
      frame = mapFrame(tick);
    }
    function restart() {
      cancelMapFrame(frame);
      if (document.hidden) return;
      draw();
      if (!motion.matches) frame = mapFrame(tick);
    }
    // Allocate just the viewport, even when the map is magnified fourfold.
    const resize = new ResizeObserver(() => {
      w = container.clientWidth;
      h = container.clientHeight;
      // Soft rain and snow don't need the full Retina backing store.
      const budget = medium ? 800_000 : touch ? 1_500_000 : 6_000_000;
      ratio = Math.min(window.devicePixelRatio, 2, Math.sqrt(budget / Math.max(1,w*h)));
      el.width = Math.round(w * ratio);
      el.height = Math.round(h * ratio);
      el.style.width = w + "px";
      el.style.height = h + "px";
      draw();
    });
    resize.observe(container);
    // Animated weather already picks up camera changes on its next frame.
    repaint.current = () => { if (motion.matches) draw(); };
    motion.addEventListener("change", restart);
    document.addEventListener("visibilitychange", restart);
    restart();
    return () => {
      repaint.current = null;
      resize.disconnect();
      cancelMapFrame(frame);
      motion.removeEventListener("change", restart);
      document.removeEventListener("visibilitychange", restart);
    };
  }, [scene, weather, viewport, medium]);

  // At night the terrain and sprites are already dimmed. Keep window lights visible.
  const stormSky = nightMode
    ? "linear-gradient(#10152229, #17192214)"
    : "linear-gradient(#07132c99, #111b30a8)";

  return <canvas aria-hidden="true" ref={canvas} data-weather={weather}
    className="pointer-events-none absolute left-0 top-0 origin-top-left"
    style={{
      transform: `scale(${1 / scale}) translate(${-offset.x}px, ${-offset.y}px)`,
      background: weather === "storm" ? stormSky
        : weather === "snow" ? (nightMode ? "rgba(194,204,217,.035)" : "rgba(205,224,242,.15)") : "rgba(16,39,62,.21)",
    }} />;
}
