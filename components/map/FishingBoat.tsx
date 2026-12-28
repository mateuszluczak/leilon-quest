"use client";

import { mapFrame, cancelMapFrame } from "./mapFrames";
import type { AudioScene } from "@/lib/city-audio";
import { useEffect, useRef } from "react";

// Coordinates on the same 1500px terrain preview as the walking routes.
const shortTrip = [
  "M658 685 C640 711 572 757 522 738",
  "M522 738 C474 699 442 677 374 662",
  "M374 662 C304 640 293 554 345 529",
  "M345 529 C407 495 480 546 529 602",
  "M529 602 C545 674 609 704 658 685",
];
// Round the east side of Idol Island, fish beyond its southern shore,
// then return along the open water west of the statues.
const islandTrip = [
  "M658 685 C637 711 578 743 568 792",
  "M568 792 C535 797 502 807 475 836 S450 869 430 876",
  "M430 876 C382 884 307 936 204 925",
  "M204 925 C111 914 96 815 151 753",
  "M151 753 C210 693 325 682 345 529",
  ...shortTrip.slice(3),
];

function makeRoute(legs: string[]) {
  return legs.map((d, i) => {
    const curve = document.createElementNS("http://www.w3.org/2000/svg", "path");
    curve.setAttribute("d", d);
    const length = curve.getTotalLength();
    const duration = length / 15;
    const stop = i === legs.length - 1 ? 4 : 6;
    const facing = curve.getPointAtLength(length).x < curve.getPointAtLength(0).x ? -1 : 1;
    return { curve, length, duration, total: duration + stop, facing };
  });
}

const mapScale = 4096 / 1500;
const rowing = [0, 1, 2, 1];
const fishing = [3, 4, 5, 6, 7];

// Plan on a shared quarter-second clock, including fishing and unloading.
// At peak speed a boat moves <5 preview pixels per tick. The extra clearance
// covers interpolation between samples, bobbing, and the 100px sprite width.
const ticksPerSecond = 4;
const clearance = 44;
type Sample = { x: number; y: number; facing: number; frame: number };
type Trip = { samples: Sample[]; start: number };

function sampleTrip(legs: string[]) {
  const samples: Sample[] = [];
  for (const [i, leg] of makeRoute(legs).entries()) {
    const { curve, length, duration, facing, total } = leg;
    for (let tick = 0; tick < total * ticksPerSecond; tick++) {
      const time = tick / ticksPerSecond;
      const progress = Math.min(time / duration, 1);
      const eased = progress * progress * (3 - 2 * progress);
      const { x, y } = curve.getPointAtLength(length * (progress + eased) / 2);
      const frame = time < duration ? rowing[tick % rowing.length]
        : i === legs.length - 1 ? 0 : fishing[Math.floor((time - duration) / 0.6) % fishing.length];
      samples.push({ x, y, facing, frame });
    }
  }
  return samples;
}

function safeTrip(candidate: Trip, fleet: (Trip | null)[], now: number) {
  return fleet.every(other => {
    if (!other) return true;
    const end = Math.min(candidate.start + candidate.samples.length, other.start + other.samples.length);
    for (let t = now; t < end; t++) {
      const a = candidate.samples[t - candidate.start];
      const b = other.samples[t - other.start];
      if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 < clearance ** 2) return false;
    }
    return true;
  });
}

// Build two diverging wave crests from the actual route, so the wake
// bends around the island and drains away when the boat stops to fish.
function wakePath(samples: Sample[], index: number, x: number, y: number) {
  let left = "", right = "", length = 0;
  let px = x, py = y;
  for (let j = index; j >= 0 && j >= index - 13; j--) {
    const point = samples[j];
    const dx = (point.x - px) * mapScale, dy = (point.y - py) * mapScale;
    const step = Math.hypot(dx, dy);
    if (step < .1) continue;
    length += step;
    const width = 8 + length * .26;
    const u = (point.x - x) * mapScale, v = (point.y - y) * mapScale;
    const cmd = left ? "L" : "M";
    left += cmd + (u - dy / step * width).toFixed(1) + " " + (v + dx / step * width * .65).toFixed(1);
    right += cmd + (u + dy / step * width).toFixed(1) + " " + (v - dx / step * width * .65).toFixed(1);
    px = point.x; py = point.y;
  }
  return left + right;
}

export default function FishingFleet({ count, scene, showWake = true }: { showWake?: boolean; scene: AudioScene; count: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const boats = Array.from(ref.current.querySelectorAll("div"));
    const wakes = Array.from(ref.current.querySelectorAll("svg"));
    const routes = [sampleTrip(shortTrip), sampleTrip(islandTrip)];
    const fleet: (Trip | null)[] = boats.map(() => null);
    const ready = boats.map(() => 0);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let clock = 0;
    let last = 0;
    let request = 0;

    // Populate the bay at first paint without stacking boats at the dock.
    fleet.forEach((_, i) => {
      const samples = routes[count === 1 ? Math.floor(Math.random() * 2) : i % 2];
      const offset = Math.floor(samples.length * i / count);
      for (let step = 0; step < samples.length; step += ticksPerSecond) {
        const trip = { samples, start: -((offset + step) % samples.length) };
        if (safeTrip(trip, fleet, 0)) {
          fleet[i] = trip;
          break;
        }
      }
    });

    function draw(now: number) {
      if (last) clock += Math.min(100, now - last) * ticksPerSecond / 1000;
      last = now;
      const tick = Math.floor(clock);
      boats.forEach((boat, i) => {
        let trip = fleet[i];
        if (trip && tick >= trip.start + trip.samples.length) {
          fleet[i] = trip = null;
          if (!boat.dataset.followed && Math.random() < 0.5) ready[i] = tick + Math.ceil((20 + Math.random() * 25) * ticksPerSecond);
        }
        if (!trip && tick >= ready[i]) {
          const first = Math.floor(Math.random() * 2);
          for (const samples of [routes[first], routes[1 - first]]) {
            const candidate = { samples, start: tick };
            if (safeTrip(candidate, fleet, tick)) {
              fleet[i] = trip = candidate;
              break;
            }
          }
          if (!trip) ready[i] = tick + ticksPerSecond;
        }
        if (!trip) {
          if (wakes[i]) wakes[i].style.opacity = "0";
          scene.boats.delete(i);
          if (!boat.dataset.followed) boat.style.opacity = "0";
          return;
        }
        const index = tick - trip.start;
        const a = trip.samples[index];
        const b = trip.samples[index + 1] ?? a;
        const x = a.x + (b.x - a.x) * (clock - tick);
        const y = a.y + (b.y - a.y) * (clock - tick);
        scene.setBoat(i, x*mapScale, y*mapScale, a.x!==b.x || a.y!==b.y);
        const wake = wakes[i];
        if (wake) {
          wake.style.transform = `translate3d(${x * mapScale - 220}px, ${y * mapScale - 205}px, 0)`;
          wake.style.opacity = String(Math.min(1, index / 5, (trip.samples.length - index) / 5));
          if (wake.dataset.tick !== String(tick)) {
            wake.dataset.tick = String(tick);
            const d = wakePath(trip.samples, index, a.x, a.y);
            for (const path of wake.querySelectorAll("path")) path.setAttribute("d", d);
          }
        }
        const bob = Math.sin(now / 580 + i * 2);
        boat.style.opacity = "1";
        boat.style.transform = `translate3d(${x * mapScale - 50}px, ${y * mapScale - 40 + bob * 1.5}px, 0) scaleX(${a.facing}) rotate(${bob * 1.4}deg)`;
        boat.style.backgroundPosition = `${-a.frame * 100}px -190px`;
      });
      request = mapFrame(draw);
    }
    function sync() {
      scene.boats.clear();
      cancelMapFrame(request);
      last = 0;
      if (!motion.matches) request = mapFrame(draw);
    }
    sync();
    motion.addEventListener("change", sync);
    return () => {
      scene.boats.clear();
      cancelMapFrame(request);
      motion.removeEventListener("change", sync);
    };
  }, [count,scene,showWake]);

  return <div ref={ref} aria-hidden="true" className="contents pointer-events-none motion-reduce:hidden">
    {showWake && Array.from({ length: count }, (_, i) => (
      <svg key={"wake" + i} className="absolute left-0 top-0" width="440" height="440" style={{opacity:0}}
        viewBox="-220 -220 440 440" fill="none" strokeLinecap="round" stroke="#d6ede5">
        <path strokeWidth="5" strokeOpacity=".12" />
        <path strokeWidth="2" strokeOpacity=".48" strokeDasharray="16 5 7 3 12 9 4 6 8 13 3 17 2 24 1 90" />
      </svg>
    ))}
    {Array.from({ length: count }, (_, i) => (
      <div key={i} data-resident="fishery" className="sprite-outline absolute left-0 top-0 transition-opacity duration-700"
        style={{ width: 100, height: 80, transform: "translateX(-100px)",
          background: "url(/sprites/buildings-workers/fishery.png) no-repeat 0 -190px" }} />
    ))}
  </div>;
}
