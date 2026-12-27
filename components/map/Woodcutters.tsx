"use client";
import { leaveMark } from "./trails";

import type { AudioScene } from "@/lib/city-audio";
import { workerTrips } from "./workerTrips";
import { useEffect, useRef } from "react";

// Paths from the yard to individual trunks, in the 1500px terrain preview.
// The southern detour skirts the small stand just east of the lumber piles.
const trails = [
  "M653 119 Q654 126 658 134",
  "M650 124 Q675 157 715 115",
  "M649 98 Q667 52 707 62",
  "M644 125 C671 151 725 138 767 112",
  "M655 109 Q657 74 670 111",
  "M654 118 Q660 151 693 119",
  "M654 102 Q672 43 723 62",
  "M648 127 C681 146 735 133 754 106",
  "M652 105 Q663 122 681 111",
  "M652 113 C660 145 734 139 784 114",
];
const mapScale = 4096 / 1500;
const walk = [1, 2, 3, 2];
// Hold the raised axe, strike quickly, then recover.
const swing = [3, 6, 4, 4, 4, 5, 5, 6, 3, 3];

function Woodcutter({ scene, trail, index }: { scene: AudioScene; trail: string; index: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const worker = ref.current;
    if (!worker) return;
    const curve = document.createElementNS("http://www.w3.org/2000/svg", "path");
    curve.setAttribute("d", trail);
    const length = curve.getTotalLength();
    const travel = length * mapScale / (27 + index % 4);
    const cycle = travel * 2 + 12;
    let time = (index * 0.618 % 1) * cycle;
    let previousFrame = -1;
    let lastStep = -1;

    return workerTrips(worker, (_now, seconds) => {
      const walking = time < travel || (time >= travel + 10 && time < cycle - 2);
      time += seconds * (walking && worker.hasAttribute("data-exhausted") ? 0.25 : 1);
      const returning = time >= travel + 10;
      const chopping = time >= travel && !returning;
      const distance = Math.max(0, Math.min(1, returning ? 1 - (time - travel - 10) / travel : time / travel)) * length;
      const point = curve.getPointAtLength(distance);
      const x = point.x * mapScale;
      const y = point.y * mapScale;
      worker.style.transform = `translate3d(${x}px, ${y}px, 0) scaleX(${returning ? -1 : 1}) scale(var(--stature, 1))`;
      worker.style.zIndex = String(Math.round(y));
      worker.style.setProperty("--shadow-x", returning ? "0.22" : "-0.22");
      const step = Math.floor(distance * mapScale / 12);
      if (walking && step !== lastStep) {
        const ahead = curve.getPointAtLength(distance+1);
        leaveMark(worker,x,y,Math.atan2(ahead.y-point.y,ahead.x-point.x),step%2 ? 2 : -2);
        lastStep = step;
      }
      let frame = walk[Math.floor(distance * mapScale / 6) % walk.length];
      if (chopping) frame = swing[Math.floor((time - travel) * 8) % swing.length];
      if (time >= cycle - 2) frame = 7;
      if (frame !== previousFrame) {
        if (chopping && frame === 5) scene.strike?.("wood", {x,y});
        // The impact pose extends 25px into the previous 100px cell.
        // Cut around the raised pose's boot and keep the axe with its handle.
        const clip = frame === 4 ? "polygon(25px 0,100% 0,100% 75px,99px 75px,99px 110px,100% 110px,100% 100%,25px 100%)"
          : frame === 5 ? "polygon(25px 0,100% 0,100% 100%,25px 100%,25px 110px,0 110px,0 75px,25px 75px)"
          : "inset(0 0 0 25px)";
        worker.style.setProperty("--clip", clip);
        worker.style.setProperty("--cell", `${25 - frame * 100}px`);
        previousFrame = frame;
      }
      if (time < cycle) return false;
      time -= cycle;
      return true;
    }, 10, 25);
  }, [scene, trail, index]);

  const pose = {
    position: "absolute", left: -75, top: -167, width: 125, height: 170,
    background: "var(--woodcutter) no-repeat var(--cell) -135px",
    clipPath: "var(--clip)", transformOrigin: "75px 167px", transform: "scale(.26)",
  } as const;
  return <div ref={ref} data-pedestrian aria-hidden="true" className="pointer-events-none absolute left-0 top-0 transition-opacity duration-700 motion-reduce:hidden"
    style={{ transform: "translateX(-200px)" }}>
    <div style={{ ...pose, transform: "matrix(1, 0, var(--shadow-x), -0.4, 0, 0) scale(.26)",
      filter: "brightness(0) blur(4px)", opacity: 0.28 }} />
    <div data-resident="lumberyard" className="sprite-outline woodcutter" style={pose} />
  </div>;
}

export default function Woodcutters({ count, scene }: { scene: AudioScene; count: number }) {
  return trails.slice(0, count).map((trail, index) => <Woodcutter scene={scene} key={trail} trail={trail} index={index} />);
}
