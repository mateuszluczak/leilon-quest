"use client";

import { useEffect, useRef } from "react";
import type { Point } from "./builderRoutes";
import type { Walker } from "@/lib/walkers";

// Foot positions traced on the 1500px-wide terrain preview used by the snow mask.
// Each character retraces the same path to avoid cutting across lots or water.
const routes: Record<Walker, Point[]> = {
  sundrin: [[921,564],[974,589],[1045,614],[1112,632],[1190,641],[1250,599],[1289,545]],
  // Barracks to the western gate.
  hazz: [[604,388],[558,365],[512,338],[464,303],[426,268],[408,242]],
  // Lane behind the tower, turning west toward the barracks.
  galio: [[990,303],[946,284],[897,295],[846,305],[797,313],[748,332],[706,355],[665,385],[623,392],[576,376]],
  // From the market, around the eastern bend and behind the tavern.
  grizzelda: [[1250,599],[1289,545],[1280,508],[1257,450],[1203,422],[1160,406],[1115,379],[1073,351],[1036,330],[994,310]],
  // Main cobbled road below the temple.
  gustaf: [[490,322],[546,361],[614,401],[682,451],[742,493],[792,529],[854,556],[921,564],[974,589],[1045,614],[1112,632],[1190,641]],
  // Planks along the fishing quay.
  valdi: [[545,499],[531,508],[531,539],[563,561],[599,579],[646,608],[674,632],[712,657],[749,686],[779,706]],
  // Temple steps to the market lane.
  merrygold: [[868,552],[910,554],[946,538],[982,516],[1020,499],[1044,483],[1087,462],[1121,449]],
  // Circle the farmhouse on the west side, clear of the fence and palisade.
  pinchwit: [[254,318],[226,324],[201,327],[175,320],[164,291],[168,266],
    [173,243],[197,237],[224,231],[252,223],[285,218],[309,229],[322,251]],
};
const scale = 4096 / 1500;
// In the original 100px cells the planted boot travels about 54px per step.
// Frame zero has a different arm/prop pose. Reserve it for stops.
const stepLength = 54 * 0.26;
const poses = [
  [0, 1], [0.38, 2], [0.77, 3], [1, 4], [1.5, 5],
  [2, 6], [2.38, 2], [2.77, 7], [3, 4], [3.5, 5],
] as const;
// Only these poses keep the beam on the shoulder with the free arm down.
const carrying = [[0, 0], [1, 1], [2, 3], [3, 1]] as const;
const footOffsets = {
  builder: [1, 0, 0, 4, 0, 0, 0, 0],
  pinchwit: [0, 2, 1, 3, 1, 0, 1, 0],
  merrygold: [0, 3, 2, 3, 2, 0, 3, 0],
  standard: [0, 5, 1, 2, 5, 0, 5, 1],
};

function Pedestrian({ name, path, crewPhase }: { name: Walker; path: Point[]; crewPhase?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const person = ref.current;
    if (!person) return;
    const builder = crewPhase !== undefined;
    const frames = builder ? carrying : poses;
    const offsets = builder ? footOffsets.builder : footOffsets[name === "pinchwit" || name === "merrygold" ? name : "standard"];
    const speed = builder ? 29 : 26 + Math.random() * 6;
    let direction = Math.random() < 0.5 ? 1 : -1;
    let index = direction === 1 ? 0 : path.length - 1;
    let distance = 0;
    // Spread the crew around the round trip, including the return leg.
    if (builder) {
      direction = crewPhase < 1 ? 1 : -1;
      index = direction === 1 ? 0 : path.length - 1;
      const lengths = path.slice(1).map(([x,y], i) => Math.hypot(x-path[i][0], y-path[i][1]) * scale);
      distance = (crewPhase % 1) * lengths.reduce((sum, length) => sum + length, 0);
      if (direction === -1) lengths.reverse();
      for (const length of lengths) {
        if (distance < length) break;
        distance -= length;
        index += direction;
      }
    }
    function updateLoad() {
      if (!builder || !person) return;
      const sprite = direction === 1 ? "builder" : "builder-empty";
      person.style.setProperty("--load", `url(/sprites/buildings-workers/${sprite}.png)`);
    }
    updateLoad();
    let stride = distance;
    let pose = -1;
    const showPose = (frame: number) => {
      if (frame === pose) return;
      pose = frame;
      person.style.setProperty("--frame", `${-frame * 26}px`);
      person.style.setProperty("--ground", `${-35 + offsets[frame] * 0.26}px`);
    };
    // Stagger departures. Each outing ends at the far end of the route.
    let pauseMs = builder || Math.random() < 0.5 ? 0 : 4000 + Math.random() * 36000;
    let timer = 0;
    person.style.opacity = "0";
    let last: number | undefined;
    let request = 0;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const tick = (now: number) => {
      const elapsed = Math.min(now - (last ?? now), 100) / 1000;
      last = now;
      if (!elapsed) person.style.opacity = "1";
      const [x,y] = path[index];
      const [toX,toY] = path[index + direction];
      const length = Math.hypot(toX - x, toY - y) * scale;
      const step = Math.min(speed * elapsed, length - distance);
      distance += step;
      stride += step;
      const fraction = distance / length;
      const lane = builder ? (crewPhase - 1) * 8 : 0;
      const footX = (x + (toX - x) * fraction) * scale + lane;
      const footY = (y + (toY - y) * fraction) * scale + lane;
      person.style.transform = `translate3d(${footX}px, ${footY}px, 0)`;
      person.style.zIndex = String(Math.round(footY));
      person.style.setProperty("--facing", toX < x ? "-1" : "1");
      const cycle = (stride / (builder ? 6.4 : stepLength)) % 4;
      let poseIndex = 0;
      while (poseIndex + 1 < frames.length && cycle >= frames[poseIndex + 1][0]) {
        poseIndex++;
      }
      showPose(frames[poseIndex][1]);
      if (distance >= length) {
        distance = 0;
        index += direction;
        if (index === 0 || index === path.length - 1) {
          direction *= -1;
          if (builder) {
            updateLoad();
            showPose(2);
          } else person.style.opacity = "0";
          pauseMs = builder ? 700 : 15000 + Math.random() * 55000;
          stride = 0;
          syncMotion();
          return;
        }
      }
      request = requestAnimationFrame(tick);
    };

    function syncMotion() {
      cancelAnimationFrame(request);
      clearTimeout(timer);
      last = undefined;
      if (motion.matches) return;
      timer = window.setTimeout(() => {
        pauseMs = 0;
        request = requestAnimationFrame(tick);
      }, pauseMs);
    }
    syncMotion();
    motion.addEventListener("change", syncMotion);
    return () => {
      motion.removeEventListener("change", syncMotion);
      clearTimeout(timer);
      cancelAnimationFrame(request);
    };
  }, [name, path, crewPhase]);

  const frame = {
    position: "absolute",
    left: -13, top: -44, width: 26, height: 45,
    backgroundImage: crewPhase !== undefined ? "var(--load)" : `url(/sprites/walking/${name}.png)`,
    backgroundSize: "208px 117px",
    backgroundPosition: "var(--frame, 0px) var(--ground, -35px)",
    backgroundRepeat: "no-repeat",
    transformOrigin: "50% 44px",
    transform: "scaleX(var(--facing, 1))",
  } as const;
  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 transition-opacity duration-500 motion-reduce:hidden"
      style={{ transform: "translateX(-100px)" }}>
      {/* Mirror the pose first, then project it southeast from the feet. */}
      <div className="absolute -left-[10px] -top-[3px] h-[7px] w-[20px]"
        style={{ background: "radial-gradient(ellipse, #1d130b70, transparent 70%)" }} />
      <div style={{ ...frame, transform: `matrix(1, 0, -0.22, -0.4, 0, 0) ${frame.transform}`,
        filter: "brightness(0) blur(1.35px)", opacity: 0.25 }} />
      <div style={frame} />
    </div>
  );
}

export default function Walkers({ names }: { names: Walker[] }) {
  return names.map(name => <Pedestrian key={name} name={name}
    path={Object.hasOwn(routes, name) ? routes[name] : routes.gustaf} />);
}

export function Builders({ path, count }: { path: Point[]; count: number }) {
  return Array.from({ length: count }, (_, i) => (
    <Pedestrian key={i} name="builder" path={path} crewPhase={2 * (i + 0.25) / count} />
  ));
}
