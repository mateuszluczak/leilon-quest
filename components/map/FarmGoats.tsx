"use client";

import { mapFrame, cancelMapFrame } from "./mapFrames";
import { useEffect, useRef } from "react";

// Foot positions in the farm's 333 × 196 sprite, on separate paths below the fence.
const paths = [
  { left: 183, right: 302, y: 141, speed: 20, start: 0.18, direction: 1 },
  { left: 103, right: 205, y: 171, speed: 17, start: 0.72, direction: -1 },
];
const feet = [293, 292, 292, 290, 292, 289, 292, 293];

export default function FarmGoats({ width, height }: { width: number; height: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const sheet = new Image();
    const shadow = document.createElement("canvas");
    const ink = shadow.getContext("2d");
    if (!ink) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const goats = paths.map(path => ({
      ...path, x: path.left + (path.right - path.left) * path.start,
      distance: 0, pause: 0,
    }));
    let last = 0;
    let request = 0;

    const draw = (now: number) => {
      const elapsed = last ? Math.min(100, now - last) / 1000 : 0;
      last = now;
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      for (const goat of goats) {
        if (goat.pause > 0) {
          goat.pause -= elapsed;
          if (goat.pause <= 0) goat.direction *= -1;
        } else {
          const step = goat.speed * elapsed;
          goat.x = Math.max(goat.left, Math.min(goat.right, goat.x + goat.direction * step));
          goat.distance += step;
          if (goat.x === goat.left || goat.x === goat.right) goat.pause = 0.5 + Math.random();
        }
        const progress = (goat.x - goat.left) / (goat.right - goat.left);
        const frame = goat.pause > 0 ? 0 : Math.floor(goat.distance / 2.2) % 8;
        const y = goat.y + Math.sin(progress * Math.PI) * 5;
        const paint = (image: CanvasImageSource) =>
          ctx.drawImage(image, frame * 100, feet[frame] - 104, 100, 104, -12.5, -26, 25, 26);

        ctx.save();
        ctx.scale(3, 3);
        ctx.translate(goat.x, y);
        ctx.fillStyle = "rgba(35,21,10,.23)";
        ctx.beginPath();
        ctx.ellipse(1, 0, 9, 2, 0, 0, Math.PI * 2);
        ctx.fill();
        // Keep the sun direction fixed as the goat turns.
        ctx.save();
        ctx.globalAlpha = 0.38;
        ctx.transform(1, 0, -0.26, -0.46, 0, 0);
        ctx.scale(goat.direction, 1);
        paint(shadow);
        ctx.restore();
        ctx.scale(goat.direction, 1);
        paint(sheet);
        ctx.restore();
      }
      if (!motion.matches) request = mapFrame(draw);
    };

    function syncMotion() {
      cancelMapFrame(request);
      last = 0;
      draw(performance.now());
    }
    sheet.onload = () => {
      shadow.width = sheet.naturalWidth;
      shadow.height = sheet.naturalHeight;
      ink.drawImage(sheet, 0, 0);
      ink.globalCompositeOperation = "source-in";
      ink.fillStyle = "#1b1009";
      ink.fillRect(0, 0, shadow.width, shadow.height);
      motion.addEventListener("change", syncMotion);
      syncMotion();
    };
    sheet.src = "/sprites/buildings-workers/goat.png";
    return () => {
      sheet.onload = null;
      motion.removeEventListener("change", syncMotion);
      cancelMapFrame(request);
    };
  }, []);

  const scale = Math.min(width / 333, height / 196);
  return <canvas ref={ref} aria-hidden="true" width={999} height={588}
    className="sprite-outline pointer-events-none absolute"
    style={{ width: 333 * scale, height: 196 * scale }} />;
}
