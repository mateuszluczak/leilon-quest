"use client";
import { mapFrame, cancelMapFrame } from "./mapFrames";
import { leaveMark } from "./trails";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { gatePassage } from "./CityGates";
import WorkerFrame from "./WorkerFrame";
import { forgeLane, type Point } from "./builderRoutes";
import { useFlicker } from "./useFlicker";
import type { AudioScene } from "@/lib/city-audio";
import type { Walker } from "@/lib/walkers";

export const FootstepContext = createContext<AudioScene | null>(null);

// Foot positions traced on the 1500px-wide terrain preview used by the snow mask.
// Each character retraces the same path to avoid cutting across lots or water.
const routes: Record<Walker, Point[]> = {
  sundrin: [[921,564],[974,589],[1045,614],[1112,632],[1190,641],[1250,599],[1289,545]],
  // Barracks to the western gate.
  hazz: [[604,388],[558,365],[512,338],[464,303],[428,273],[398,248],[359,205]],
  // Lane behind the tower, turning west toward the barracks.
  galio: [[990,303],[946,284],[897,295],[846,305],...forgeLane,[665,385],[623,392],[576,376]],
  // From the market, around the eastern bend and behind the tavern.
  grizzelda: [[1250,599],[1289,545],[1280,508],[1257,450],[1203,422],[1160,406],[1115,379],[1073,351],[1036,330],[994,310]],
  // Main cobbled road below the temple.
  gustaf: [[490,322],[546,361],[614,401],[682,451],[742,493],[792,529],[854,556],[921,564],[974,589],[1045,614],[1112,632],[1190,641]],
  // Planks along the fishing quay.
  valdi: [[545,499],[531,508],[531,539],[563,561],[599,579],[646,608],[674,632],[712,657],[749,686],[779,706]],
  // From the fishery across the quay to the short boat landing.
  silla: [[747,682],[712,657],[690,643],[665,628],[641,640],[623,652]],
  // Temple steps to the market lane.
  merrygold: [[868,552],[910,554],[946,538],[982,516],[1020,499],[1044,483],[1087,462],[1121,449]],
  // Circle the farmhouse on the west side, clear of the fence and palisade.
  pinchwit: [[254,318],[226,324],[201,327],[175,320],[164,291],[168,266],
    [173,243],[197,237],[224,231],[252,223],[285,218],[309,229],[322,251]],
};
// Western gate, market, waterfront and temple circuits.
const northRoad = [...routes.galio].reverse();
const patrols: Point[][] = [
  [...routes.hazz].reverse().concat(northRoad.slice(1), [...routes.grizzelda].reverse()),
  [...routes.gustaf, [1230,646], [1281,680], [1332,737]],
  [...routes.valdi].reverse().concat([[559,482],[588,424],[623,392]], northRoad.slice(2)),
  [...routes.hazz].reverse().concat(routes.gustaf.slice(3,7), routes.merrygold, [[1169,432],[1203,422]]),
];
const march = [[0,0],[0.5,1],[1,2],[1.5,3],[2,4],[2.5,5],[3,6],[3.5,7]] as const;

function Torch() {
  const ref = useRef<HTMLDivElement>(null);
  useFlicker(ref, true);
  return (
    <div ref={ref} className="absolute inset-0" style={{ transform: "scaleX(var(--chat-facing, var(--facing, 1)))" }}>
      <div className="absolute rounded-full" style={{
        left: -54, top: -45, width: 96, height: 70,
        background: "radial-gradient(ellipse, #ffae475c, #ff862529 44%, transparent 72%)",
      }} />
      <div className="absolute rounded-full" style={{
        left: -36, top: "calc(var(--ground) - 25px)", width: 54, height: 54,
        background: "radial-gradient(circle, #fff4ad 1%, #ffb13b99 10%, #ff78243d 32%, transparent 71%)",
      }} />
    </div>
  );
}

export function Patrols({ count, night }: { count: number; night: boolean }) {
  return Array.from({ length: count }, (_, i) => (
    <Pedestrian key={i} name="guard" night={night} path={patrols[i % patrols.length]}
      patrolPhase={(0.32 + i * 0.618) % 2} />
  ));
}

const wayHome: Point[] = [[1120,440],[1169,432],[1195,410],[1160,406],[1115,379],
  [1073,351],[990,303],[946,284],[897,295],[846,305],[812,232],[770,215],[705,232],[647,256],[615,290]];
// The second half of the sheet carries the same bottle throughout.
const stagger = [[0,4],[0.8,7],[1.55,6],[2,5],[2.65,6],[3.3,7]] as const;

export function TavernGuests() {
  return <Pedestrian name="tavern" path={wayHome} guests />;
}

const scale = 4096 / 1500;
// Local feet on the 553×397 market artwork. Follow the open crescent
// between the fountain basin and the two stalls, clear of the barrels.
const marketPath: Point[] = [[124,243],[134,275],[149,305],[178,329],
  [219,341],[263,332],[293,311],[313,281],[348,263],[378,276],[390,308],[367,339]]
  .map(([x,y]) => [x / scale, y / scale]);

export function MarketWalker({ width, height, x, y }: { width: number; height: number; x:number; y:number }) {
  const ratio = Math.min(width / 553, height / 397);
  return (
    <div className="absolute pointer-events-none origin-top-left" style={{
      left: (width - 553 * ratio) / 2, top: (height - 397 * ratio) / 2, transform: `scale(${ratio})`,
    }}>
      <Pedestrian name="brina" path={marketPath} originX={x+(width-553*ratio)/2} originY={y+(height-397*ratio)/2} ratio={ratio} />
    </div>
  );
}
// In the original 100px cells the planted boot travels about 54px per step.
// Frame zero has a different arm/prop pose. Reserve it for stops.
const stepLength = 54 * 0.26;
const poses = [
  [0, 1], [0.38, 2], [0.77, 3], [1, 4], [1.5, 5],
  [2, 6], [2.38, 2], [2.77, 7], [3, 4], [3.5, 5],
] as const;
// Only these poses keep the beam on the shoulder with the free arm down.
const carrying = [[0, 0], [1, 1], [2, 3], [3, 1]] as const;
// Lowest opaque boot pixel in each 100px frame, projected to the same ground line.
const adultFeet:Record<string,number[]>={
  3:[299,301,301,297,301,297,297,301],
  4:[302,305,304,294,295,305,302,300],
  5:[301,303,301,296,301,297,297,303],
  6:[302,305,305,295,296,305,302,300],
};
const footOffsets = {
  builder: [1, 0, 0, 4, 0, 0, 0, 0],
  pinchwit: [0, 2, 1, 3, 1, 0, 1, 0],
  merrygold: [0, 3, 2, 3, 2, 0, 3, 0],
  standard: [0, 5, 1, 2, 5, 0, 5, 1],
};

// Platform centres in native map pixels. A watch replaces a walk for the same actor.
// Fill both gates before doubling the watch at either gate.
const gateTowers: Point[] = [[1048,636], [3541,1645], [1239,536], [3397,1766]];
const waterfront: Point[] = [[276,907],[2414,2296]];
export const GateStaff = createContext(0);

export function GateWatch({night}:{night:boolean}) {
  const count = useContext(GateStaff);
  return gateTowers.slice(0,count).map(([x,y]) => (
    <div key={x} data-pedestrian aria-hidden className="absolute pointer-events-none"
      style={{left:x,top:y,zIndex:y+270,"--ground":"-38px","--facing":x<2000?-1:1} as React.CSSProperties}>
      <div data-resident="palisade" className="absolute sprite-outline" style={{
        left:-13,top:-44,width:26,height:45,transform:"scaleX(var(--facing))",
        background:`url(/sprites/buildings-workers/barracks-${night?"night":"day"}.png) 0 -38px / 208px 117px no-repeat`
      }}/>
      {night && <Torch/>}
    </div>
  ));
}
const occupiedTowers = new Set<Point>();

type Loft = React.RefObject<HTMLDivElement | null>;

function Pedestrian({ galioLoft, originX=0, originY=0, ratio=1, name, path: originalPath, constructionPath, crewPhase, patrolPhase, night, guests, neighbor }: {
  galioLoft?:Loft; originX?:number; originY?:number; ratio?:number;
  name: Walker; path: Point[]; constructionPath?: Point[] | null; crewPhase?: number; patrolPhase?: number; night?: boolean; guests?: boolean; neighbor?: Neighbor;
}) {
  const scene = useContext(FootstepContext);
  const guard = patrolPhase !== undefined;
  const assigned = useContext(GateStaff);
  const reserved = guard || name==="hazz" || name==="gustaf" ? assigned : 0;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const person = ref.current;
    if (!person) return;
    const passage = gatePassage(person,scene);
    const followed = () => !!person.querySelector("[data-followed]");
    // A site visit uses the final stretch of the builders’ route. One actor
    // alternates between the guild and the site, even when the project changes.
    const inspection = constructionPath?.slice(-2);
    let path = inspection && Math.random() < .5 ? inspection : originalPath;
    const canWatch = guard || name === "hazz" || name === "gustaf";
    let tower: Point | undefined;
    const builder = crewPhase !== undefined;
    const phase = crewPhase ?? patrolPhase;
    const frames = guests ? stagger : guard || neighbor || name === "brina" ? march : builder ? carrying : poses;
    const offsets = builder ? footOffsets.builder : footOffsets[name === "pinchwit" || name === "merrygold" ? name : "standard"];
    const speed = neighbor ? neighbors[neighbor].speed : guests ? 14 : guard ? 26 : builder ? 29 : name === "hazz" ? 9 : 26 + Math.random() * 6;
    let direction = guests || path === inspection || Math.random() < 0.5 ? 1 : -1;
    let index = direction === 1 ? 0 : path.length - 1;
    let distance = 0;
    // Spread the crew around the round trip, including the return leg.
    if (phase !== undefined) {
      direction = phase < 1 ? 1 : -1;
      index = direction === 1 ? 0 : path.length - 1;
      const lengths = path.slice(1).map(([x,y], i) => Math.hypot(x-path[i][0], y-path[i][1]) * scale);
      distance = (phase % 1) * lengths.reduce((sum, length) => sum + length, 0);
      if (direction === -1) lengths.reverse();
      for (const length of lengths) {
        if (distance < length) break;
        distance -= length;
        index += direction;
      }
    }
    function updateLoad() {
      if (!builder || !person) return;
      person.toggleAttribute("data-empty", direction !== 1);
    }
    updateLoad();
    let stride = distance;
    const bored = name === "hazz" ? new Image() : null;
    if (bored) bored.src = "/sprites/walking/hazz-bored.png";
    let untilBreak = bored ? 5 + Math.random() * 6 : Infinity;
    let breakTime = 0;
    let breakLength = 0;
    let pose = -1;
    const resumePatrol = () => {
      if (!breakLength) return;
      person.style.removeProperty("--hazz-sheet");
      breakTime = breakLength = 0;
      untilBreak = 14 + Math.random() * 14;
      pose = -1;
    };
    const showPose = (frame: number) => {
      if (frame === pose) return;
      pose = frame;
      if (builder) {
        person.dataset.pose = String(frame);
        person.dataset.lift = String(offsets[frame]);
        return;
      }
      person.style.setProperty("--frame", `${-frame * 26}px`);
      if (neighbor==="adult"){
        const feet=adultFeet[person.dataset.residentSheet??"3"];
        person.style.setProperty("--ground", (44-(feet[frame]+1)*.26)+"px");
        return;
      }
      person.style.setProperty("--ground", `${neighbor === "child" ? -32 : guests ? -31 + ([0,4,2,1][frame - 4] * -0.26) : guard ? -38 + (frame % 2 ? 0 : 1) : -35 + offsets[frame] * 0.26}px`);
    };
    // Stagger departures. Each outing ends at the far end of the route.
    let passes = 0;
    let pauseMs = neighbor || name === "brina" ? 0 : guests ? 2000 + Math.random() * 6000 : phase !== undefined || Math.random() < 0.5 ? 0 : 4000 + Math.random() * 36000;
    let timer = 0;
    person.style.opacity = "0";
    let last: number | undefined;
    let request = 0;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    let facing = "";
    let depth = "";
    const tick = (now: number) => {
      const elapsed = Math.min(now - (last ?? now), 100) / 1000;
      last = now;
      if (person.dataset.chatting) {
        resumePatrol();
        showPose(0);
        request = mapFrame(tick);
        return;
      }
      if (!elapsed) {
        person.style.opacity = "1";
        person.toggleAttribute("data-social", !guests);
      }
      // Count only time spent walking. Hold the gaze on each side before
      // returning to the exact same stride, without footsteps or snow marks.
      if (bored && bored.complete && bored.naturalWidth && elapsed && (untilBreak -= elapsed) <= 0) {
        if (!breakLength) {
          breakLength = 6 + Math.random() * 4;
          person.style.setProperty("--hazz-sheet", "url(/sprites/walking/hazz-bored.png)");
          pose = -1;
        }
        breakTime += elapsed;
        if (breakTime < breakLength) {
          const frame = [0,1,2,2,2,3,4,5,6,6,6,7,0][Math.floor(13 * breakTime / breakLength)];
          if (pose !== frame) {
            pose = frame;
            person.style.setProperty("--frame", `${-frame * 26}px`);
            person.style.setProperty("--ground", frame >= 4 && frame <= 6 ? "-35.26px" : "-35px");
          }
          request = mapFrame(tick);
          return;
        }
        resumePatrol();
      }
      const [x,y] = path[index];
      const [toX,toY] = path[index + direction];
      const length = Math.hypot(toX - x, toY - y) * scale;
      const pace = guests ? 1 + 0.32 * Math.sin(stride / 6) : 1;
      const effort = person.hasAttribute("data-exhausted") ? 0.25 : 1;
      const step = Math.min(speed * pace * effort * elapsed, length - distance);
      distance += step;
      stride += step;
      const fraction = distance / length;
      const lane = builder ? (crewPhase - 1) * 8 : 0;
      const footX = (x + (toX - x) * fraction) * scale + lane;
      const footY = (y + (toY - y) * fraction) * scale + lane;
      if (canWatch || builder) passage(originX+footX*ratio,originY+footY*ratio);
      person.style.transform = `translate3d(${footX}px, ${footY}px, 0) scale(var(--stature, 1))`;
      const nextDepth = String(Math.round(footY));
      if (nextDepth !== depth) person.style.zIndex = depth = nextDepth;
      const nextFacing = (toX < x) !== guard ? "-1" : "1";
      if (nextFacing !== facing) {
        facing = nextFacing;
        person.style.setProperty("--facing", facing);
      }
      if (neighbor === "child") scene?.children.set(person, {x: footX, y: footY});
      const unit = guests ? 5 : builder ? 6.4 : stepLength;
      const cycle = (stride / unit) % 4;
      // The short carrying and staggering poses take two cells per footfall.
      const footfall = guests || builder ? 2 * unit : unit;
      if (Math.floor(stride / footfall) !== Math.floor((stride - step) / footfall)) {
        const point = {x:originX + footX*ratio, y:originY + footY*ratio};
        leaveMark(person, point.x, point.y, Math.atan2(toY-y,toX-x), Math.floor(stride/footfall)%2 ? 2 : -2);
        scene?.strike?.("feet", point);
        if (guard) scene?.strike?.("armor", point);
      }
      let poseIndex = 0;
      while (poseIndex + 1 < frames.length && cycle >= frames[poseIndex + 1][0]) {
        poseIndex++;
      }
      showPose(frames[poseIndex][1]);
      if (distance >= length) {
        distance = 0;
        index += direction;
        if (index === 0 || index === path.length - 1) {
          if (guests && !followed()) {
            person.style.opacity = "0";
            index = 0;
            stride = 0;
            pauseMs = 12000 + Math.random() * 13000;
            syncMotion();
            return;
          }
          direction *= -1;
          if (builder) {
            updateLoad();
            showPose(2);
          }
          if (followed()) {
            showPose(0);
            pauseMs = 1000;
          } else if (inspection && path === inspection && index === path.length - 1) {
            showPose(0);
            pauseMs = 3200 + Math.random() * 3000;
          } else if (inspection) {
            person.style.opacity = "0";
            path = path === inspection ? originalPath : inspection;
            direction = 1;
            index = 0;
            pauseMs = 5000 + Math.random() * 9000;
          } else if (name === "brina") {
            const rest = ++passes >= 2 && (passes >= 4 || Math.random() < 0.5);
            pauseMs = rest ? 12000 + Math.random() * 20000 : 3500;
            if (rest) {
              passes = 0;
              person.style.opacity = "0";
            }
          } else if (neighbor || guard || builder) {
            pauseMs = neighbor ? 1000 + Math.random() * 2200 : guard ? 1200 : 700;
          } else {
            person.style.opacity = "0";
            pauseMs = 15000 + Math.random() * 55000;
          }
          stride = 0;
          syncMotion();
          return;
        }
      }
      request = mapFrame(tick);
    };

    function releaseTower() {
      if (tower) occupiedTowers.delete(tower);
      tower = undefined;
    }

    function startWatch() {
      const posts = gateTowers.slice(reserved);
      if (guard) posts.push(...waterfront);
      const free = posts.filter(point => !occupiedTowers.has(point));
      if (!free.length) {
        request = mapFrame(tick);
        return;
      }
      tower = free[Math.floor(Math.random() * free.length)];
      occupiedTowers.add(tower);
      const [x, y] = tower;
      showPose(0);
      person!.style.transform = `translate3d(${x}px, ${y}px, 0) scale(var(--stature, 1))`;
      depth = facing = "";
      person!.style.zIndex = String(y+270);
      person!.style.setProperty("--facing", (x < 2000) !== guard ? "-1" : "1");
      person!.style.opacity = "1";
      timer = window.setTimeout(function endWatch() {
        if (followed()) { timer = window.setTimeout(endWatch, 1000); return; }
        person!.style.opacity = "0";
        timer = window.setTimeout(() => {
          releaseTower();
          const choices = (guard ? patrols : [routes.hazz, routes.gustaf]).filter(route => route !== path);
          path = choices[Math.floor(Math.random() * choices.length)];
          direction = Math.random() < 0.5 ? 1 : -1;
          index = direction === 1 ? 0 : path.length - 1;
          distance = stride = 0;
          request = mapFrame(tick);
        }, 2000 + Math.random() * 4000);
      }, 18000 + Math.random() * 24000);
    }

    let sleeping: HTMLDivElement | null = null;
    function leaveLoft() {
      if (sleeping) sleeping.hidden = true;
      sleeping = null;
    }
    function syncMotion() {
      passage();
      leaveLoft();
      resumePatrol();
      if (neighbor === "child" && person) scene?.children.delete(person);
      cancelMapFrame(request);
      clearTimeout(timer);
      releaseTower();
      person!.removeAttribute("data-social");
      last = undefined;
      if (motion.matches) return;
      if (galioLoft?.current && !followed() && (pauseMs > 0 || Math.random() < .5)) {
        const loft = galioLoft.current;
        person!.style.opacity = "0";
        pauseMs = 0;
        timer = window.setTimeout(() => {
          if (!loft.isConnected) {
            request = mapFrame(tick);
            return;
          }
          sleeping = loft;
          loft.hidden = false;
          timer = window.setTimeout(function wake() {
            if (loft.hasAttribute("data-followed")) {
              timer = window.setTimeout(wake, 1000);
              return;
            }
            leaveLoft();
            timer = window.setTimeout(()=>{ request = mapFrame(tick); }, 1800);
          }, 8400 * (2 + Math.floor(Math.random()*3)));
        }, 1200);
        return;
      }
      if (canWatch && !followed() && Math.random() < 0.35) {
        person!.style.opacity = "0";
        timer = window.setTimeout(startWatch, pauseMs);
        pauseMs = 0;
        return;
      }
      timer = window.setTimeout(() => {
        pauseMs = 0;
        request = mapFrame(tick);
      }, pauseMs);
    }
    syncMotion();
    motion.addEventListener("change", syncMotion);
    return () => {
      passage();
      if (neighbor === "child") scene?.children.delete(person);
      releaseTower();
      resumePatrol();
      leaveLoft();
      motion.removeEventListener("change", syncMotion);
      clearTimeout(timer);
      cancelMapFrame(request);
    };
  }, [reserved, galioLoft, scene, originX, originY, ratio, name, originalPath, constructionPath, crewPhase, patrolPhase, guard, guests, neighbor]);

  const frame = {
    position: "absolute",
    left: -13, top: -44, width: 26, height: 45,
    backgroundImage: neighbor==="adult" ? "var(--adult-sheet, url(/sprites/buildings-workers/residential-3.png))" : neighbor ? `url(/sprites/buildings-workers/residential-${neighbors[neighbor].sheet}.png)`
      : guests ? "url(/sprites/buildings-workers/tavern.png)" : guard ? `url(/sprites/buildings-workers/barracks-${night ? "night" : "day"}.png)`
      : name === "hazz" ? "var(--hazz-sheet, url(/sprites/walking/hazz.png))" : `url(/sprites/walking/${name}.png)`,
    backgroundSize: "208px 117px",
    backgroundPosition: "var(--frame, 0px) var(--ground, -35px)",
    backgroundRepeat: "no-repeat",
    transformOrigin: "50% 44px",
    transform: neighbor === "child" ? "scale(.85) scaleX(var(--chat-facing, var(--facing, 1)))" : "scaleX(var(--chat-facing, var(--facing, 1)))",
  } as const;
  return (
    <div ref={ref} data-pedestrian aria-hidden="true" className="pointer-events-none absolute left-0 top-0 transition-opacity duration-500 motion-reduce:hidden"
      style={{ transform: "translateX(-100px)" }}>
      {/* Mirror the pose first, then project it southeast from the feet. */}
      <div className="absolute -left-[10px] -top-[3px] h-[7px] w-[20px]"
        style={{ background: "radial-gradient(ellipse, #1d130b70, transparent 70%)" }} />
      {crewPhase !== undefined ? <WorkerFrame kind="builder" /> : <>
        <div style={{ ...frame, transform: `matrix(1, 0, -0.22, -0.4, 0, 0) ${frame.transform}`,
          filter: "brightness(0) blur(1.35px)", opacity: 0.25 }} />
        <div data-resident={guard ? "barracks" : guests ? "tavern" : neighbor}
          data-lane={neighbor ? originalPath[0].join() : undefined}
          data-walker={guard || guests || neighbor ? undefined : name}
          className={guests ? "sprite-outline tavern-guests" : "sprite-outline"} style={frame} />
      </>}
      {guard && night && <Torch />}
    </div>
  );
}

export default function Walkers({ names, constructionPath, galioLoft }: { galioLoft: Loft; names: Walker[]; constructionPath: Point[] | null }) {
  return names.map(name => <Pedestrian key={name} name={name}
    galioLoft={name === "galio" ? galioLoft : undefined}
    constructionPath={name === "grizzelda" ? constructionPath : null}
    path={Object.hasOwn(routes, name) ? routes[name] : routes.gustaf} />);
}

export function Builders({ path, count }: { path: Point[]; count: number }) {
  return Array.from({ length: count }, (_, i) => (
    <Pedestrian key={i} name="builder" path={path} crewPhase={2 * (i + 0.25) / count} />
  ));
}

// Keep the western turns below the sloping palisade and above the roofline.
const homeLanes: Point[][] = [
  [[665,258],[693,244],[730,222],[768,207]],
  [[596,292],[572,274],[549,252],[532,241],[516,243]],
  [[603,292],[630,297],[656,326],[681,341],[710,330]],
  [[564,361],[537,344],[507,324],[484,310],[459,290]],
];
const campLanes: Point[][] = [
  [[1207,855],[1219,838],[1233,819],[1256,798],[1270,778]],
  [[1110,829],[1091,840],[1073,855],[1054,875]],
  [[1209,892],[1248,886],[1281,868],[1315,843]],
  [[1159,929],[1181,921],[1200,908],[1218,901],[1231,897]],
];

type Neighbor = "child" | "elder" | "adult";
const neighbors = {
  child: { sheet: 1, speed: 36 },
  elder: { sheet: 2, speed: 14 },
  adult: { sheet: 3, speed: 23 },
};

export function Neighbors({ child, elder, adult, adultCandidates, homes, camp }: Record<Neighbor, number> & { adultCandidates: number; homes: boolean; camp: boolean }) {
  const [slots, setSlots] = useState<{ path: Point[]; kind: Neighbor }[]>([]);
  useEffect(() => {
    const lanes = [...(homes ? homeLanes : []), ...(camp ? campLanes : [])];
    // The same resident cannot occupy two lanes.
    const available = { child, elder, adult: Math.min(adult, adultCandidates) };
    const count = Math.min(lanes.length, child + elder + available.adult, Math.ceil((child + elder + adult) / 5));
    const active = new Map<number, { path: Point[]; kind: Neighbor }>();
    const timers: number[] = [];
    const publish = () => setSlots(Array.from(active.values()));

    function visit(i: number) {
      let draw = Math.random() * (available.child + available.elder + available.adult);
      const kind = (Object.keys(available) as Neighbor[]).find(k => (draw -= available[k]) < 0)!;
      const free = lanes.filter(path => !Array.from(active.values()).some(slot => slot.path === path));
      const path = free[Math.floor(Math.random() * free.length)];
      available[kind]--;
      active.set(i, { path, kind });
      publish();
      timers[i] = window.setTimeout(function leave() {
        const sprite = document.querySelector(`[data-lane="${path[0].join()}"]`);
        if (sprite?.hasAttribute("data-followed") || sprite?.closest("[data-chatting]")) {
          timers[i] = window.setTimeout(leave, 1000);
          return;
        }
        active.delete(i);
        available[kind]++;
        publish();
        timers[i] = window.setTimeout(() => visit(i), 1500 + Math.random() * 3500);
      }, 18000 + Math.random() * 24000);
    }

    timers[0] = window.setTimeout(() => {
      publish();
      for (let i = 0; i < count; i++) timers[i] = window.setTimeout(() => visit(i), i * (500 + Math.random() * 750));
    }, 0);
    return () => timers.forEach(clearTimeout);
  }, [child, elder, adult, adultCandidates, homes, camp]);

  return slots.map(({path, kind}) => <Pedestrian key={path[0].join()} name={kind} path={path} neighbor={kind} />);
}
