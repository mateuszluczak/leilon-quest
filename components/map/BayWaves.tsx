"use client";

import { mapFrame, cancelMapFrame } from "./mapFrames";
import type { AudioScene } from "@/lib/city-audio";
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

// The canvas is a crop of the map, starting at y=90 in the same 900×617
// coordinates used by the shore mask. Keep offset, CSS height and drawing in sync.
const cropTop = 90;
const cropHeight = 617 - cropTop;

export default function BayWaves({scene,animated=true}:{animated?:boolean;scene:AudioScene}) {

  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    // Spatial audio still needs the shoreline when the wave canvas is disabled.
    const ctx = (canvas ?? document.createElement("canvas")).getContext("2d");
    if (!ctx) return;
    const water = new Path2D(bay);
    const waterPoints = [];
    for(let y=105;y<617;y+=24) for(let x=10;x<800;x+=24) {
      if(ctx.isPointInPath(water,x,y,"evenodd")) waterPoints.push({x:x*4096/900,y:y*2806/617});
    }
    scene.setWater(waterPoints);
    if (!canvas) return () => scene.setWater([]);
    // Spend fewer fill pixels on the translucent crests on touch devices.
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const density = touch ? 1 : 2;
    canvas.width = 800*density;
    canvas.height = Math.ceil(cropHeight*density);
    ctx.save();
    ctx.resetTransform();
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

    const sy = canvas.height / cropHeight;
    ctx.setTransform(density, 0, 0, sy, 0, -sy*cropTop);
    ctx.clip(water, "evenodd");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let request = 0;
    let last = -Infinity;
    function draw(now: number) {
      request = mapFrame(draw);
      const camera = scene.camera;
      if (!ctx || !camera?.scale) return;
      const overview = touch && camera.scale < .65;
      if (now - last < (overview ? 98 : 60)) return;
      last = now;
      // Keep a margin for crests and panning between animation frames.
      const sx = 900 / (4096 * camera.scale), sy = 617 / (2806 * camera.scale);
      const left = Math.max(0, -camera.x*sx - 30);
      const top = Math.max(cropTop, -camera.y*sy - 30);
      const right = Math.min(800, (camera.width-camera.x)*sx + 30);
      const bottom = Math.min(617, (camera.height-camera.y)*sy + 30);
      if (top >= bottom || left >= right) return;
      const weather = scene.weather;
      const wet = weather === "rain" || weather === "storm";
      ctx.save();
      ctx.beginPath();
      ctx.rect(left,top,right-left,bottom-top);
      ctx.clip();
      ctx.clearRect(left,top,right-left,bottom-top);
      for (let i=0; i<waves.length; i++) {
        const w = waves[i];
        // At overview scale the smallest crests are subpixel on tablets.
        if (overview && w.size < 5.3) continue;
        if (w.x < left-14 || w.x > right+14 || w.y < top-6 || w.y > bottom+6) continue;
        const t = now * 0.001 * w.speed + w.phase;
        if (wet) {
          // A drop expands and dies away before another strikes nearby.
          const cycle = t * (weather === "storm" ? .79 : .52);
          const age = cycle % 1;
          if (age > .69) continue;
          const progress = age / .69;
          const cx = w.x + 1.4 * Math.sin(Math.floor(cycle) + w.phase);
          const cy = w.y + 1.5 * Math.cos(Math.floor(cycle) + w.phase);
          const radius = .28 + progress * w.size * .58;
          ctx.globalAlpha = .58 * (1 - progress);
          ctx.lineWidth = .48;
          ctx.strokeStyle = "#b8d5d6";
          ctx.beginPath();
          ctx.ellipse(cx, cy, radius, radius * .44, 0, 0, Math.PI * 2);
          if (progress > .43) {
            const inner = radius * .55;
            ctx.moveTo(cx + inner, cy);
            ctx.ellipse(cx, cy, inner, inner * .44, 0, 0, Math.PI * 2);
          }
          ctx.stroke();
          continue;
        }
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
        // Broken glints travel across a crest as the wave peaks.
        if (fade > .76) {
          const shine = (fade - .76) / .24;
          const glint = x + r * .38 * Math.sin(t * 2 + w.phase);
          ctx.fillStyle = "#e3e1bf";
          ctx.globalAlpha = .32 * shine * shine;
          ctx.fillRect(glint - r*.25, y - .53, r*.52, .45);
          ctx.fillRect(glint + r*.32, y - .65, r*.14, .32);
          ctx.globalAlpha *= .48;
          ctx.fillRect(glint - r*.4, y + 1.65, r*.46, .38);
        }
      }
      ctx.restore();
    }

    let visible=false;
    function sync() {
      cancelMapFrame(request);
      if(visible && !motion.matches && !document.hidden) request=mapFrame(draw);
    }
    const observer = new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      sync();
    });
    observer.observe(canvas);
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      ctx.restore();
      scene.setWater([]);
      cancelMapFrame(request);
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [scene,animated]);

  if (!animated) return null;
  return <canvas ref={ref} aria-hidden="true" width={1600} height={2 * cropHeight}
    className="pointer-events-none absolute left-0 motion-reduce:hidden"
    style={{ top: cropTop / 617 * 100 + "%", height: cropHeight / 617 * 100 + "%", width: 800 / 900 * 100 + "%" }} />;
}
