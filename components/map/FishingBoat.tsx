"use client";

import { useEffect, useRef } from "react";

// Coordinates on the same 1500px terrain preview as the walking routes.
// The return leg passes north of Idol Island and south of the quay.
const legs = [
  "M658 685 C640 711 572 757 522 738",
  "M522 738 C474 699 442 677 374 662",
  "M374 662 C304 640 293 554 345 529",
  "M345 529 C407 495 480 546 529 602",
  "M529 602 C545 674 609 704 658 685",
];
const mapScale = 4096 / 1500;
const rowing = [0, 1, 2, 1];
const fishing = [3, 4, 5, 6, 7];

export default function FishingBoat({ index, count }: { index: number; count: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const boat = ref.current;
    if (!boat) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const route = legs.map((d, i) => {
      const curve = document.createElementNS("http://www.w3.org/2000/svg", "path");
      curve.setAttribute("d", d);
      const length = curve.getTotalLength();
      const duration = length / 15;
      const stop = i === legs.length - 1 ? 4 : 6;
      return { curve, length, duration, total: duration + stop };
    });
    // Include fishing stops when spacing boats around the circuit.
    const circuit = route.reduce((sum, section) => sum + section.total, 0);
    let leg = 0;
    let time = circuit * index / count;
    while (time >= route[leg].total) {
      time -= route[leg].total;
      leg++;
    }
    let last = 0;
    let request = 0;
    let previousFrame = -1;

    const tick = (now: number) => {
      const { curve, length, duration } = route[leg];
      if (last) time += Math.min(100, now - last) / 1000;
      last = now;
      const progress = Math.min(time / duration, 1);
      const eased = progress * progress * (3 - 2 * progress);
      const point = curve.getPointAtLength(length * (progress + eased) / 2);
      const docked = leg === route.length - 1;
      const stopTime = time - duration;
      const bob = Math.sin(now / 580 + index * 2);
      const facing = leg < 3 ? -1 : 1;
      boat.style.transform = `translate3d(${point.x * mapScale - 50}px, ${point.y * mapScale - 40 + bob * 1.5}px, 0) scaleX(${facing}) rotate(${bob * 1.4}deg)`;
      // Each cell is 100 × 450. The boat, oars and ripples occupy rows 190–269.
      const frame = stopTime < 0
        ? rowing[Math.floor(time * 4) % rowing.length]
        : docked ? 0 : fishing[Math.floor(stopTime / 0.6) % fishing.length];
      if (frame !== previousFrame) {
        boat.style.backgroundPosition = `-${frame * 100}px -190px`;
        previousFrame = frame;
      }
      if (time >= route[leg].total) {
        time -= route[leg].total;
        leg = (leg + 1) % route.length;
      }
      request = requestAnimationFrame(tick);
    };

    function syncMotion() {
      cancelAnimationFrame(request);
      last = 0;
      if (!motion.matches) request = requestAnimationFrame(tick);
    }
    syncMotion();
    motion.addEventListener("change", syncMotion);
    return () => {
      cancelAnimationFrame(request);
      motion.removeEventListener("change", syncMotion);
    };
  }, [index, count]);

  return <div ref={ref} aria-hidden="true"
    className="pointer-events-none absolute left-0 top-0 motion-reduce:hidden"
    style={{
      width: 100, height: 80, transform: "translateX(-100px)",
      background: "url(/sprites/buildings-workers/fishery.png) no-repeat 0 -190px",
    }} />;
}
