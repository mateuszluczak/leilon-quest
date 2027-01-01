"use client";

import { splitRunners } from "./builderRoutes";
import { tierOf } from "@/lib/guild";
import { plotById, plotProjects, plotCrew, designAt, buildingCrew } from "@/lib/plots";
import { Town, TownNameplates, Walls } from "./Town";
import { PlotTargets, projectSite, type PlotView } from "./Plots";
import { useTranslation } from "@/lib/i18n";
import { useRef, useState, useCallback, useMemo, useEffect, useLayoutEffect } from "react";
import { POINTS_OF_INTEREST, type PointOfInterest } from "@/lib/points-of-interest";
import CivicModal from "@/components/hud/CivicModal";
import type { BuildingWithNpcs, MapSettings } from "@/lib/types";
import { Unburied } from "./Unburied";
import { awaitsPlacement, siteDistrict } from "@/lib/city-grid";
import BuildingSpot, { BuildingNameplate } from "./BuildingSpot";
import { builderRoute } from "./builderRoutes";
import { isBuildingClosed } from "@/lib/game-data";
import type { LocateCitizen } from "@/components/hud/MobileNavigation";
import { citizenVoice } from "@/lib/citizen-voices";
import type { WalkerProfile } from "@/lib/walkers";
import WalkerTooltip, { ResidentCard, type TrackResident } from "./WalkerTooltip";
import { GateButtons, GateFronts, Portcullises, SoulsGate } from "./CityGates";
import Walkers, { GateStaff, GateWatch, FootstepContext, Builders, Patrols, TavernGuests, Neighbors } from "./Walkers";
import BayDepth from "./BayDepth";
import BayWaves from "./BayWaves";
import SelectionArrow from "./SelectionArrow";
import ConstructionDust from "./ConstructionDust";
import TerrainWeather from "./TerrainWeather";
import { citySources, type AudioScene } from "@/lib/city-audio";
import MarketCart from "./MarketCart";
import FishingFleet from "./FishingBoat";
import Woodcutters from "./Woodcutters";
import type { Walker } from "@/lib/walkers";
import type { Weather } from "@/lib/weather";
import WeatherLayer from "./WeatherLayer";
import PalisadeNameplate from "./PalisadeNameplate";

// Canonical map canvas dimensions — all coordinates and sizes are in these pixels
const MAP_W = 4096;
const MAP_H = 2806;

// ── Storm sprite config ────────────────────────────────────────────────────
// Update STORM_W / STORM_H when the sprite dimensions change.
const STORM_SPRITE = "/sprites/storm.png";
const STORM_W = 1665; // px in map-canvas coordinates
const STORM_H = 972;  // px in map-canvas coordinates
// ──────────────────────────────────────────────────────────────────────────

// Silhouettes traced on the base map. Only these pixels cover passing sprites.
const foregroundDetails = [
  { left: 1590, top: 1570, width: 220, height: 184, // quay crane, including the two ropes
    outline: "61px 18px,65px 10px,73px 6px,83px 14px,181px 48px,187px 55px,184px 67px,185px 109px,189px 115px,193px 152px,177px 157px,174px 149px,178px 117px,182px 109px,182px 67px,172px 68px,166px 60px,92px 39px,92px 137px,76px 137px,76px 31px,66px 24px,51px 136px,49px 136px,64px 23px" },
];

const MAX_SCALE = 4;

/**
 * Clamp offset so the scaled map never exposes the dark background.
 * If the scaled map is smaller than the container on an axis, center it.
 */
function clampOffset(
  ox: number, oy: number,
  cw: number, ch: number,
  scaledW: number, scaledH: number,
): { x: number; y: number } {
  return {
    x: scaledW <= cw
      ? Math.round((cw - scaledW) / 2)
      : Math.max(cw - scaledW, Math.min(0, ox)),
    y: scaledH <= ch
      ? Math.round((ch - scaledH) / 2)
      : Math.max(ch - scaledH, Math.min(0, oy)),
  };
}

interface CityMapProps {
  parcels:PlotView;
  siteLocator?: React.RefObject<((id: string) => DOMRect | null) | null>;
  locator?: React.RefObject<LocateCitizen | null>;
  scene: AudioScene;
  sprites:ReadonlySet<string>;
  season:string;
  buildings: BuildingWithNpcs[];
  palisadeBuilding?: boolean;
  gateGuards?: number;
  palisadeLevel: number;
  palisadeMapX: number;
  palisadeMapY: number;
  selectedPoiId: string | null;
  selectedBuildingId: string | null;
  onBuildingClick: (building: BuildingWithNpcs, rect: DOMRect) => void;
  onPoiClick: (point: PointOfInterest, anchor: DOMRect) => void;
  onPalisadeClick?: (rect: DOMRect) => void;
  hiddenBuildings?: string[];
  concealedBuildings?: string[];
  unburied?:number;
  settlers?:number;
  residential?: MapSettings["residential"];
  showWalkers: boolean;
  walkers?: Walker[];
  walkerCandidates?: MapSettings["walkerCandidates"];
  walkerLines?: MapSettings["walkerLines"];
  walkerProfiles?: MapSettings["walkerProfiles"];
  graphics?: "Low" | "Medium" | "High";
  weather?: Weather;
  stormActive?: boolean;
  stormMessage?: string;
  nightMode?: boolean;
}

export default function CityMap({
  parcels={design:"house",setDesign:()=>{},land:{base:0,levels:{}},open:false,selected:"",filter:"all",choose:()=>{}},
  locator, siteLocator,
  scene,
  sprites,
  season,
  buildings,
  palisadeBuilding,
  gateGuards = 0,
  palisadeLevel,
  palisadeMapX,
  palisadeMapY,
  selectedPoiId,
  selectedBuildingId,
  onBuildingClick,
  onPoiClick,
  onPalisadeClick,
  hiddenBuildings = [],
  concealedBuildings = [],
  showWalkers,
  walkers,
  walkerProfiles,
  walkerCandidates,
  walkerLines,
  settlers, unburied=0, residential,
  graphics = "High",
  weather: actualWeather = "clear",
  stormActive = false,
  stormMessage = "",
  nightMode = false,
}: CityMapProps) {
  const tr = useTranslation();
  const [stormModalOpen, setStormModalOpen] = useState(false);
  const [bgError, setBgError] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);
  const guild = buildings.find(b => b.id === "builders_guild");
  const routes = useMemo(() => {
    if (!guild) return [];
    const routes = plotProjects(parcels.land).flatMap(job=>{
      const site=projectSite(job.id);
      return site ? [{id:job.id,weight:plotCrew(designAt(parcels.land,job.id),job.target),
        path:builderRoute(guild,site,palisadeMapX,palisadeMapY,palisadeLevel,plotById.get(job.id)?.zone)}] : [];
    });
    for(const b of buildings) {
      if(!b.upgradeEndDate || hiddenBuildings.includes(b.id) || concealedBuildings.includes(b.id)) continue;
      routes.push({id:b.id,weight:buildingCrew(b.id,tierOf(b.level)+1),path:builderRoute(guild,b,palisadeMapX,palisadeMapY,palisadeLevel,siteDistrict(b))});
    }
    if(palisadeBuilding) routes.push({id:"palisade",weight:buildingCrew("palisade",palisadeLevel+1),path:builderRoute(guild,null,palisadeMapX,palisadeMapY)});
    return routes;
  },[guild,parcels.land,buildings,hiddenBuildings,concealedBuildings,palisadeBuilding,palisadeLevel,palisadeMapX,palisadeMapY]);
  const constructionPath = routes[0]?.path ?? null;
  const tracker = useRef<TrackResident | null>(null);
  const [located, setLocated] = useState<{x:number;y:number;person:WalkerProfile} | null>(null);
  useEffect(() => {
    if (!located) return;
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setLocated(null); };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [located]);
  const selected = selectedBuildingId
    ? buildings.find(b => b.id === selectedBuildingId && !hiddenBuildings.includes(b.id))
    : undefined;
  const selectedPoi = selectedPoiId ? POINTS_OF_INTEREST.find(p => p.id === selectedPoiId) : undefined;
  const [gateMarker,setGateMarker] = useState<{x:number;y:number}|null>(null);
  useEffect(()=>{ if(selectedBuildingId!=="palisade") setGateMarker(null); },[selectedBuildingId]);
  const marker = located ?? (selectedPoi ? { x:selectedPoi.x, y:selectedPoi.y - selectedPoi.height/2 }
    : selected ? { x:selected.mapX + selected.spriteSize/2, y:selected.mapY }
    : selectedBuildingId === "palisade" ? gateMarker ?? {x:palisadeMapX + 55, y:palisadeMapY}
    : null);
  const [scale, setScale] = useState(0.3);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const worldRef = useRef<HTMLDivElement>(null);
  const markerRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const animated = graphics === "High";
  const detailed = graphics !== "Low";
  const weather = detailed ? actualWeather : "clear";
  const winter = detailed && (season === "Nightal" || weather === "snow");
  const trailSurface = winter ? "snow" : weather;
  const autumn = season === "Eleint" && !winter;
  const spring = season === "Ches" && !winter;
  const crops = !detailed || winter ? undefined : spring ? "seedlings" : autumn ? "stubble" : season==="Kythorn" ? "grain" : undefined;
  const summerSun = season === "Kythorn" && weather === "clear" && !nightMode;
  const galioLoft = useRef<HTMLDivElement>(null);
  const terrainRef = useRef<HTMLImageElement>(null);
  const dragging = useRef(false);
  const lastMouse = useRef({ x: 0, y: 0 });

  // Input can arrive faster than Safari paints. Never derive a gesture from
  // the last React render: accumulate every delta and paint just once per frame.
  const scaleRef = useRef(scale);
  const offsetRef = useRef(offset);
  const size = useRef({width:0, height:0});
  const pending = useRef(0);
  const paint = useCallback(() => {
    pending.current = 0;
    const world = worldRef.current;
    if (!world) return;
    const {x,y} = offsetRef.current;
    const zoom = scaleRef.current;
    const {width,height} = size.current;
    const resized = scene.camera?.scale !== zoom;
    world.style.transform = `translate(${x}px,${y}px) scale(${zoom})`;
    scene.setCamera({x,y,scale:zoom,width,height,fit:Math.max(width/MAP_W,height/MAP_H)});
    if (resized) {
      world.querySelectorAll<HTMLElement>("[data-counter-scale]").forEach(label => {
        label.style.setProperty("--inverse-zoom", String(1/zoom));
      });
    }
    const arrow = markerRef.current;
    if (arrow) {
      arrow.style.left = (x + Number(arrow.dataset.x)*zoom - 10)+"px";
      arrow.style.top = Math.max(4,y + Number(arrow.dataset.y)*zoom - 24)+"px";
    }
    const canvas = world.hasAttribute("data-precipitation") && world.querySelector<HTMLElement>("[data-weather]");
    if (canvas) canvas.style.transform = `scale(${1/zoom}) translate(${-x}px,${-y}px)`;
  }, [scene]);
  const moveCamera = useCallback((zoom:number, position:{x:number;y:number}) => {
    scaleRef.current = zoom;
    offsetRef.current = position;
    if (!pending.current) pending.current = requestAnimationFrame(paint);
  }, [paint]);
  // Sync declarative labels, selection and reduced-motion weather at rest.
  const settle = useCallback(() => {
    setScale(scaleRef.current);
    setOffset(offsetRef.current);
  }, []);
  useLayoutEffect(() => () => {
    cancelAnimationFrame(pending.current);
    pending.current = 0;
    scene.setCamera();
  }, [scene]);

  useLayoutEffect(() => {
    scene.season = season;
    scene.setWeather(actualWeather);
    return () => scene.setWeather("clear");
  }, [scene, actualWeather, season]);

  useLayoutEffect(() => {
    scene.setSources(citySources(buildings.filter(b=>!awaitsPlacement(b)), [...hiddenBuildings, ...concealedBuildings, ...(settlers === 0 ? ["settlers_camp"] : [])], nightMode,
      palisadeBuilding ? { x:palisadeMapX, y:palisadeMapY } : undefined));
  }, [scene, settlers, buildings, hiddenBuildings, concealedBuildings, nightMode, palisadeBuilding, palisadeMapX, palisadeMapY]);

  /** Minimum scale: map fills the container (no exposed background). */
  // Screen pixels per millisecond. Integrate exponential drag independently of FPS.
  const pan = useRef({vx:0, vy:0, time:0, frame:0});
  const brake = useCallback(() => {
    const p = pan.current;
    cancelAnimationFrame(p.frame);
    p.frame = p.vx = p.vy = 0;
    p.time = performance.now();
  }, []);
  useEffect(() => brake, [brake]);

  const shift = useCallback((dx:number, dy:number) => {
    const {width:w,height:h} = size.current;
    const s = scaleRef.current;
    const prev = offsetRef.current;
    const next = clampOffset(prev.x+dx, prev.y+dy, w, h, MAP_W*s, MAP_H*s);
    if (next.x!==prev.x || next.y!==prev.y) moveCamera(s,next);
  }, [moveCamera]);
  const movePan = useCallback((dx:number, dy:number) => {
    const p = pan.current;
    const now = performance.now();
    const dt = Math.max(8, now-p.time);
    const weight = 1-Math.exp(-dt/32);
    p.vx += weight*(dx/dt-p.vx);
    p.vy += weight*(dy/dt-p.vy);
    p.time = now;
    shift(dx,dy);
  }, [shift]);
  const coast = useCallback(() => {
    const p = pan.current;
    let last = performance.now();
    const speed = Math.hypot(p.vx,p.vy);
    if (speed < .08 || last-p.time > 105 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      settle();
      return;
    }
    const frictionMs = 285;
    const factor = Math.min(1,2.7/speed);
    let vx = p.vx*factor, vy = p.vy*factor;
    function tick(now:number) {
      const decay = Math.exp(-Math.max(0,now-last)/frictionMs);
      last = now;
      shift(vx*frictionMs*(1-decay), vy*frictionMs*(1-decay));
      vx *= decay;
      vy *= decay;
      p.frame = Math.hypot(vx,vy) > .025 ? requestAnimationFrame(tick) : 0;
      if (!p.frame) settle();
    }
    p.frame = requestAnimationFrame(tick);
  }, [shift, settle]);

  /**
   * Zoom to newScale, keeping the map point that is under screen point
   * (cx, cy) stationary.
   */
  const zoomAt = useCallback((newScale: number, cx: number, cy: number) => {
    brake();
    const c = containerRef.current;
    if (!c) return;
    const { x: ox, y: oy } = offsetRef.current;
    const prev = scaleRef.current;

    // Map coordinate under the pivot point before zoom
    const mapX = (cx - ox) / prev;
    const mapY = (cy - oy) / prev;

    // New offset so that same map coordinate stays under the pivot
    const newOx = cx - mapX * newScale;
    const newOy = cy - mapY * newScale;

    moveCamera(newScale, clampOffset(newOx, newOy, c.clientWidth, c.clientHeight, MAP_W * newScale, MAP_H * newScale));
    settle();
  }, [brake, moveCamera, settle]);

  // The target may be inside a scaled building (Brina, Torver) or a boat.
  // Read its rendered centre so all sprites share one tracking camera.
  const follow = useCallback((dx: number, dy: number, elapsed: number, dt: number) => {
    brake();
    const viewport = containerRef.current;
    if (!viewport) return;
    const {clientWidth:w, clientHeight:h} = viewport;
    const current = scaleRef.current;
    const offset = offsetRef.current;
    const ease = 1 - Math.exp(-dt / (elapsed < 550 ? 110 : 55));
    const scale = elapsed < 550 && current < 1.6 ? current + (1.6-current)*ease : current;
    const x = (w/2 + dx - offset.x) / current;
    const y = (h/2 + dy - offset.y) / current;
    const next = clampOffset(w/2 - x*scale + dx*(1-ease), h/2 - y*scale + dy*(1-ease),
      w, h, MAP_W*scale, MAP_H*scale);
    if (scale !== current || Math.hypot(next.x-offset.x, next.y-offset.y) > .25) {
      moveCamera(scale,next);
      settle();
    }
  }, [brake, moveCamera, settle]);

  const centerSite = useCallback((point: {x:number; y:number; height:number}) => {
    tracker.current?.(null);
    brake();
    const {width,height} = size.current;
    const zoom = Math.max(Math.min(1.35, (height-96)/point.height), width/MAP_W, height/MAP_H);
    moveCamera(zoom,clampOffset(width/2-point.x*zoom,height/2-(point.y+point.height/2)*zoom,
      width,height,MAP_W*zoom,MAP_H*zoom));
    settle();
  }, [brake, moveCamera, settle]);

  useLayoutEffect(() => {
    if (!siteLocator) return;
    siteLocator.current = id => {
      const viewport = containerRef.current?.getBoundingClientRect();
      if (!viewport || hiddenBuildings.includes(id) || concealedBuildings.includes(id)) return null;
      const b = buildings.find(site => site.id === id);
      const point = id === "palisade" ? {x:palisadeMapX+55, y:palisadeMapY, height:100, width:110}
        : b && !awaitsPlacement(b) && {x:b.mapX+b.spriteSize/2, y:b.mapY, height:b.spriteHeight || b.spriteSize, width:b.spriteSize};
      if (!point) return null;
      setLocated(null);
      centerSite(point);
      const zoom = scaleRef.current;
      return new DOMRect(viewport.left + offsetRef.current.x + (point.x-point.width/2)*zoom,
        viewport.top + offsetRef.current.y + point.y*zoom, point.width*zoom, point.height*zoom);
    };
    return () => { siteLocator.current = null; };
  }, [siteLocator, buildings, hiddenBuildings, concealedBuildings, palisadeMapX, palisadeMapY, centerSite]);

  useLayoutEffect(() => {
    if (!locator) return;
    locator.current = (person, notable) => {
      const {id,buildingId} = person;
      if (tracker.current?.(id)) {
        setLocated(null);
        return true;
      }
      if (!buildingId || hiddenBuildings.includes(buildingId) || concealedBuildings.includes(buildingId)) return false;
      const building = buildings.find(b => b.id === buildingId);
      const point = buildingId === "palisade" && palisadeLevel >= 2
        ? {x:palisadeMapX+55, y:palisadeMapY, height:100}
        : building && {x:building.mapX+building.spriteSize/2, y:building.mapY, height:building.spriteHeight || building.spriteSize};
      if (!point) return false;
      centerSite(point);
      setLocated({...point, person});
      const voice = notable
        ? Object.keys(walkerProfiles ?? {}).find(key => walkerProfiles?.[key].id === id)
        : citizenVoice(buildingId === "palisade" ? "barracks" : buildingId, person.gender, walkerLines ?? {});
      const lines = voice ? walkerLines?.[voice] ?? [] : [];
      scene.speak?.(String(id), voice ?? "", lines, person.status === "exhausted");
      if (!lines.length) scene.openBuilding?.(buildingId);
      return true;
    };
    return () => { locator.current = null; };
  }, [locator, walkerProfiles, walkerLines, scene, buildings, hiddenBuildings, concealedBuildings, palisadeLevel, palisadeMapX, palisadeMapY, centerSite]);

  // ── Mouse pan ────────────────────────────────────────────────────────────
  const onMouseDown = useCallback((e: React.MouseEvent) => {
    brake();
    dragging.current = true;
    lastMouse.current = { x: e.clientX, y: e.clientY };
  }, [brake]);

  const onMouseMove = useCallback((e: React.MouseEvent) => {
    if (!dragging.current) return;
    const dx = e.clientX - lastMouse.current.x;
    const dy = e.clientY - lastMouse.current.y;
    lastMouse.current = { x: e.clientX, y: e.clientY };
    movePan(dx,dy);
  }, [movePan]);

  const stopDrag = useCallback(() => {
    if (dragging.current) coast();
    dragging.current = false;
  }, [coast]);

  // ── Scroll-wheel zoom (non-passive so we can preventDefault) ─────────────
  useEffect(() => {
    const c = containerRef.current;
    if (!c) return;

    function onWheel(e: WheelEvent) {
      e.preventDefault();

      // Normalize deltaY to pixels regardless of deltaMode
      let px = e.deltaY;
      if (e.deltaMode === 1) px *= 30;   // lines → pixels
      else if (e.deltaMode === 2) px *= 300; // pages → pixels

      const factor = Math.exp(-px * 0.001);
      const minS = Math.max(c!.clientWidth / MAP_W, c!.clientHeight / MAP_H);
      const newScale = Math.max(minS, Math.min(MAX_SCALE, scaleRef.current * factor));

      const rect = c!.getBoundingClientRect();
      zoomAt(newScale, e.clientX - rect.left, e.clientY - rect.top);
    }

    c.addEventListener("wheel", onWheel, { passive: false });
    return () => c.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  // ── Touch pan + pinch-to-zoom (non-passive so preventDefault works on iOS) ─
  const lastTouches = useRef<Touch[]>([]);

  useEffect(() => {
    const c = containerRef.current;
    if (!c) return;

    let left = 0, top = 0;
    function onTouchStart(e: TouchEvent) {
      ({left,top} = c!.getBoundingClientRect());
      brake();
      lastTouches.current = Array.from(e.touches);
    }

    function onTouchMove(e: TouchEvent) {
      e.preventDefault();
      const touches = Array.from(e.touches);
      if (!c) return;

      if (touches.length === 1 && lastTouches.current.length >= 1) {
        const dx = touches[0].clientX - lastTouches.current[0].clientX;
        const dy = touches[0].clientY - lastTouches.current[0].clientY;
        movePan(dx,dy);
      } else if (touches.length === 2 && lastTouches.current.length >= 2) {
        const prevDist = Math.hypot(
          lastTouches.current[0].clientX - lastTouches.current[1].clientX,
          lastTouches.current[0].clientY - lastTouches.current[1].clientY,
        );
        const newDist = Math.hypot(
          touches[0].clientX - touches[1].clientX,
          touches[0].clientY - touches[1].clientY,
        );
        if (prevDist === 0) { lastTouches.current = touches; return; }

        const {width, height} = size.current;
        const fit = Math.max(width/MAP_W, height/MAP_H);
        const old = scaleRef.current;
        const zoom = Math.max(fit, Math.min(MAX_SCALE, old * (newDist / prevDist) ** 1.35));
        const [a,b] = lastTouches.current;
        const [u,v] = touches;
        const prev = offsetRef.current;
        const x = (u.clientX+v.clientX)/2-left - ((a.clientX+b.clientX)/2-left-prev.x)*zoom/old;
        const y = (u.clientY+v.clientY)/2-top - ((a.clientY+b.clientY)/2-top-prev.y)*zoom/old;
        moveCamera(zoom,clampOffset(x,y,width,height,MAP_W*zoom,MAP_H*zoom));
      }

      lastTouches.current = touches;
    }

    function onTouchEnd(e: TouchEvent) {
      if (e.type === "touchend" && !e.touches.length && lastTouches.current.length === 1) coast();
      else { brake(); settle(); }
      lastTouches.current = Array.from(e.touches);
    }

    c.addEventListener("touchstart", onTouchStart, { passive: false });
    c.addEventListener("touchmove",  onTouchMove,  { passive: false });
    c.addEventListener("touchend",   onTouchEnd,   { passive: false });
    c.addEventListener("touchcancel", onTouchEnd);
    return () => {
      c.removeEventListener("touchcancel", onTouchEnd);
      c.removeEventListener("touchstart", onTouchStart);
      c.removeEventListener("touchmove",  onTouchMove);
      c.removeEventListener("touchend",   onTouchEnd);
    };
  }, [moveCamera, settle, movePan, coast, brake]);

  // ── Fit map to container ─────────────────────────────────────────────────
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let previous: { width: number; height: number; fit: number } | undefined;

    function resize() {
      if (!container) return;
      const { clientWidth: width, clientHeight: height } = container;
      if (!width || !height || (previous?.width === width && previous.height === height)) return;

      // Preserve the zoom relative to the minimum and the point under the viewport centre.
      const fit = Math.max(width / MAP_W, height / MAP_H);
      const oldScale = scaleRef.current;
      const centreX = previous ? (previous.width / 2 - offsetRef.current.x) / oldScale : MAP_W / 2;
      const centreY = previous ? (previous.height / 2 - offsetRef.current.y) / oldScale : MAP_H / 2;
      const zoom = previous ? oldScale / previous.fit : 1;
      const next = Math.max(fit, Math.min(MAX_SCALE, fit * zoom));
      previous = { width, height, fit };
      size.current = {width,height};
      moveCamera(next,clampOffset(width / 2 - centreX * next, height / 2 - centreY * next,
        width, height, MAP_W * next, MAP_H * next));
      cancelAnimationFrame(pending.current);
      paint();
      settle();
    }

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    return () => observer.disconnect();
  }, [moveCamera,paint,settle]);

  // Panning and tracking only move the world container. Preserve the subtree
  // (and its sprite timers) until the actual contents of the map change.
  const targetScale = parcels.open ? scale : 1;
  const worldLayers = useMemo(() => {
    function workerPairs(id: string) {
      if ((nightMode && id !== "barracks") || hiddenBuildings.includes(id) || concealedBuildings.includes(id)) return 0;
      const site = buildings.find(b => b.id === id);
      if (!site || site.level === "ruined" || (site.upgradeEndDate && id !== "builders_guild" && id !== "barracks")) return 0;
      return Math.floor(site.workers / 2);
    }
    const visitable = (id: string) => buildings.some(b => b.id === id && b.level !== "ruined" && !b.upgradeEndDate)
      && !hiddenBuildings.includes(id) && !concealedBuildings.includes(id);
    const guests = nightMode && ["tavern", "residential"].every(id => {
      const site = buildings.find(b => b.id === id);
      return site && !hiddenBuildings.includes(id) && !concealedBuildings.includes(id)
        && site.level !== "ruined" && !site.upgradeEndDate && !isBuildingClosed(site);
    });
    const runners=splitRunners(routes.map(r=>r.weight),workerPairs("builders_guild"));
    const boatCount = workerPairs("fishery");
    const grave=buildings.find(b=>b.id==="graveyard"&&!awaitsPlacement(b)
      && !hiddenBuildings.includes(b.id)&&!concealedBuildings.includes(b.id));
    return <>
        {!bgError ? (
          <img
            ref={terrainRef}
            src="/sprites/map-background.webp"
            alt={tr("City of Leilon")}
            className="absolute inset-0 h-full w-full"
            draggable={false}
            onError={() => setBgError(true)}
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{ background: "radial-gradient(ellipse at 40% 50%, #2d4a1e 0%, #1e3412 30%, #162610 55%, #0f1c0a 100%)" }}
          />
        )}

        {detailed && !bgError && <BayDepth terrain={terrainRef}
          sunlight={nightMode ? 0 : weather === "storm" ? .2 : weather === "clear" ? 1 : .55} />}
        <Walls level={palisadeLevel}/>
        <Portcullises level={palisadeLevel}/>
        {winter && !bgError && (
          <img
            src="/sprites/terrain-snow.webp"
            alt=""
            className="pointer-events-none absolute inset-0 h-full w-full"
            draggable={false}
          />
        )}

        {detailed && !bgError && <TerrainWeather animated={animated} spring={spring} winter={winter} autumn={autumn} weather={weather} />}
        {!bgError && <BayWaves animated={animated} scene={scene} />}
        <div key={`trails-${trailSurface}`} data-trails={trailSurface} aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 transition-opacity duration-1000"
          style={{ background: "rgba(7, 7, 10, .73)", opacity: nightMode ? 1 : 0 }} />
        <div className="absolute inset-0 isolate pointer-events-none">
          <SoulsGate level={palisadeLevel} night={nightMode} winter={winter}/>
          <GateFronts winter={winter} level={palisadeLevel} night={nightMode}/>
          {unburied>0&&<Unburied site={grave} count={unburied} night={nightMode}/>}
          <Town crops={crops} storm={weather==="storm"} detailed={detailed} onHighlight={setHighlight} inspect={parcels.inspectLot} pl={tr.language==="pl"} selected={parcels.selected} land={parcels.land} winter={winter} night={nightMode} animated={animated}/>
          {!bgError && foregroundDetails.map(({left, top, width, height, outline}) => (
            <div key={left} aria-hidden="true" className="absolute pointer-events-none" style={{
              left, top, width, height, zIndex: top + height,
              clipPath: `polygon(${outline})`,
              backgroundImage: winter
                ? "url(/sprites/terrain-snow.webp), url(/sprites/map-background.webp)"
                : "url(/sprites/map-background.webp)",
              backgroundPosition: `-${left}px -${top}px`,
              backgroundSize: `${MAP_W}px ${MAP_H}px`,
            }}>
              <div className="absolute inset-0 transition-opacity duration-1000"
                style={{ background: "rgba(7, 7, 10, .73)", opacity: nightMode ? 1 : 0 }} />
            </div>
          ))}
          {animated && palisadeBuilding && <div className="absolute pointer-events-none"
            style={{left:palisadeMapX-112,top:palisadeMapY+70,width:334,height:100,zIndex:palisadeMapY+160}}>
            <ConstructionDust id="palisade" night={nightMode} />
          </div>}
          {detailed && !nightMode && weather !== "storm" && visitable("fishery") &&
            <div className="quay-cat absolute motion-reduce:hidden" aria-hidden="true">
              <i /><i />
            </div>}
          <FootstepContext.Provider value={scene}>
          {showWalkers && <GateStaff.Provider value={palisadeLevel>=2 ? gateGuards : 0}>
            <GateWatch night={nightMode}/>
            {routes.map((route,i)=><Builders key={route.id} path={route.path} count={runners[i]} />)}
            {!nightMode && residential && <Neighbors {...residential} adultCandidates={walkerCandidates?.adult?.length ?? 0} homes={visitable("residential")} camp={visitable("settlers_camp")} />}
            {!nightMode && visitable("market") && <MarketCart dust={animated} scene={scene} />}
            {guests && <TavernGuests />}
            <Patrols count={workerPairs("barracks")} night={nightMode} />
            <Woodcutters scene={scene} count={workerPairs("lumberyard")} />
            {boatCount > 0 && <FishingFleet showWake={animated} scene={scene} count={boatCount} />}
            {!nightMode && walkers?.length ? <Walkers galioLoft={galioLoft} names={walkers.filter(name => name !== "brina" && name !== "torver" && name !== "ailon")} constructionPath={constructionPath} /> : null}
          </GateStaff.Provider>}
          {buildings
            .filter((b) => !hiddenBuildings.includes(b.id) && !awaitsPlacement(b))
            .map((building) => (
              <BuildingSpot settlers={settlers} detailed={detailed} animated={animated} scene={scene} assets={sprites}
                galioLoft={building.id === "tower_of_talivar" && showWalkers && !nightMode && walkers?.includes("galio") ? galioLoft : undefined}
                onHighlight={setHighlight}
                ailon={showWalkers && building.id === "tavern" && walkers?.includes("ailon")}
                torver={showWalkers && building.id === "smithy" && walkers?.includes("torver")}
                brina={showWalkers && building.id === "market" && walkers?.includes("brina")}
                key={building.id}
                building={building}
                nightMode={nightMode}
                snow={winter}
                cropStorm={weather === "storm"}
                crops={crops}
                onClick={onBuildingClick}
                concealed={concealedBuildings.includes(building.id)}
              />
            ))}
          </FootstepContext.Provider>
          {parcels.open && <PlotTargets view={parcels} scale={targetScale} buildings={buildings} hidden={hiddenBuildings} concealed={concealedBuildings} inspect={onBuildingClick}/>}
        </div>

        {detailed && !nightMode && weather !== "storm" && (
          <div className="city-sky absolute inset-0 overflow-hidden pointer-events-none motion-reduce:hidden" aria-hidden="true">
            {animated && <div className="cloud-shadows" style={{ opacity: weather === "clear" ? 1 : .55 }}>
              <i /><i /><i /><i />
            </div>}
            <div className="bay-gull"><i /></div>
            <div className="bay-gull returning"><i /></div>
          </div>
        )}

    </>;
  }, [crops, routes, parcels, targetScale, animated, detailed, autumn, bgError, buildings, concealedBuildings, constructionPath, hiddenBuildings,
    gateGuards, nightMode, onBuildingClick, palisadeBuilding, palisadeLevel, palisadeMapX, palisadeMapY,
    settlers, unburied, residential, scene, season, selectedBuildingId, showWalkers, spring, sprites, tr,
    trailSurface, walkerCandidates, walkers, weather, winter]);

  return (
    <div
      ref={containerRef}
      className="relative flex-1 overflow-hidden bg-stone-950 select-none cursor-grab active:cursor-grabbing"
      style={{ touchAction: "none" }}
      onPointerDownCapture={e => { if (!(e.target as Element).closest("[data-resident-card]")) setLocated(null); }}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={stopDrag}
      onMouseLeave={stopDrag}
    >
      {/* ── Map world ── always MAP_W×MAP_H; buildings use % coords inside */}
      <div
        ref={worldRef}
        data-precipitation={weather !== "clear" ? "" : undefined}
        data-map-world
        data-storm-wind={animated && weather === "storm" ? "" : undefined}
        className="absolute top-0 left-0"
        style={{
          width: MAP_W,
          height: MAP_H,
          transformOrigin: "0 0",
          willChange: "transform",
        }}
      >
        {worldLayers}
        {stormActive && (
          <StormSprite showCloud={detailed} mapScale={scale} onOpen={() => setStormModalOpen(true)} />
        )}

        {weather !== "clear" && (
          <WeatherLayer medium={!animated} scene={scene} key={weather} weather={weather} nightMode={nightMode} viewport={containerRef}
            scale={scale} offset={offset} />
        )}

        {/* Building name plates — above the veil so they stay readable at night */}
        {!parcels.open && <TownNameplates land={parcels.land} scale={scale} pl={tr.language==="pl"} highlight={highlight}/>}
        {!parcels.open && buildings
          .filter((b) => !hiddenBuildings.includes(b.id) && !awaitsPlacement(b))
          .filter(b => b.id === highlight)
          .map((building) => (
            <BuildingNameplate
              key={building.id}
              building={building}
              mapScale={scale}
              concealed={concealedBuildings.includes(building.id)}
            />
          ))}

        {!parcels.open && POINTS_OF_INTEREST.map((point) => (
          <button
            key={point.id}
            aria-expanded={selectedPoiId === point.id}
            type="button"
            aria-haspopup="dialog"
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              onPoiClick(point, event.currentTarget.getBoundingClientRect());
            }}
            className="map-poi group absolute cursor-pointer rounded-full focus-visible:outline-amber-200"
            style={{
              left: point.x - point.width / 2, top: point.y - point.height / 2,
              width: point.width, height: point.height,
            }}
          >
            <span data-counter-scale className={`opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 absolute left-1/2 top-[80%] whitespace-nowrap rounded-sm border border-[#c8a84b]/45 bg-[#0c0700]/85 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-[#d0bc88]`}
              style={{ transform: `translateX(-50%) scale(var(--inverse-zoom, ${1 / scale}))`, transformOrigin: "top center", fontFamily: "var(--font-cinzel), Georgia, serif" }}>
              {tr(point.name)}
            </span>
          </button>
        ))}

        {/* Palisade nameplate — same scaled-world layer as other building labels */}
        {!parcels.open && palisadeLevel>=2 && <GateButtons pl={tr.language==="pl"} onOpen={(rect,point)=>{setGateMarker(point);onPalisadeClick?.(rect);}}/>}
        <PalisadeNameplate
          underConstruction={palisadeBuilding}
          level={palisadeLevel}
          mapX={palisadeMapX}
          mapY={palisadeMapY}
          mapScale={scale}
          onClick={(rect) => onPalisadeClick?.(rect)}
        />
      </div>

      {detailed && (autumn || summerSun) && <div aria-hidden className="absolute inset-0 pointer-events-none mix-blend-soft-light"
        style={summerSun
          ? { background: "linear-gradient(145deg,#ffedbb,#e6a862)", opacity: .13 }
          : { background: "linear-gradient(145deg,#ffa43a,#a13920)", opacity: nightMode ? .05 : weather === "clear" ? .2 : .11 }
        } />}
      {marker && <div data-map-arrow ref={markerRef} data-x={marker.x} data-y={marker.y} aria-hidden="true" className="absolute pointer-events-none z-20"
        style={{left:offset.x + marker.x*scale - 10, top:Math.max(4,offset.y + marker.y*scale - 24)}}>
        <SelectionArrow />
      </div>}

      {located && <ResidentCard people={[located.person]} close={() => setLocated(null)}
        position={{left:`clamp(8px, ${offset.x + located.x*scale + 52}px, 100% - 312px)`,
          top:`clamp(8px, ${offset.y + located.y*scale}px, 100% - 220px)`}} />}
      {showWalkers && !parcels.open && <WalkerTooltip trackerRef={tracker} profiles={walkerProfiles} follow={follow} candidates={walkerCandidates} lines={walkerLines} scene={scene} />}

      {/* ── Storm modal — outside the scaled world so fixed positioning works correctly ── */}
      {stormActive && stormModalOpen && (
        <StormModal message={stormMessage} onClose={() => setStormModalOpen(false)} />
      )}

    </div>
  );
}

// ── StormSprite ───────────────────────────────────────────────────────────
// Rendered inside the scaled world div — scales/pans with buildings.
// Badge is counter-scaled so it always appears the same size on screen.

function StormSprite({ showCloud, mapScale, onOpen }: { showCloud: boolean; mapScale: number; onOpen: () => void }) {
  const tr = useTranslation();
  const [spriteErr, setSpriteErr] = useState(false);
  const badgePx = 44; // on-screen size in pixels

  return (
    // Only the viewport should clip the drifting layers, not the sprite bounds.
    <div className="pointer-events-none absolute z-10 select-none" style={{ bottom: 0, right: 0, width: STORM_W, height: STORM_H }}>
      {showCloud && (!spriteErr ? (
        <div className="absolute inset-0">
          <img
            className="storm-bank"
            src={STORM_SPRITE}
            alt={tr("Storm")}
            draggable={false}
            onError={() => setSpriteErr(true)}
          />
          <div className="storm-scud" aria-hidden="true"
            style={{ backgroundImage: `url(${STORM_SPRITE})` }} />
        </div>
      ) : (
        <div style={{
          width: STORM_W, height: STORM_H,
          background: "radial-gradient(ellipse at 60% 80%, #0a1a2e 0%, #060e1a 100%)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 120, opacity: 0.6,
        }}>
          ⛈
        </div>
      ))}

      {/* Badge — red urgency tone, bottom-right of sprite */}
      <button data-counter-scale
        onClick={onOpen}
        onMouseDown={(e) => e.stopPropagation()}
        className="pointer-events-auto"
        title={tr("Storm warning")}
        style={{
          position: "absolute",
          right: "9%",
          bottom: "9%",
          width: badgePx,
          height: badgePx,
          borderRadius: "50%",
          background: "linear-gradient(135deg, #b91c1c 0%, #dc2626 100%)",
          border: "2px solid rgba(255,255,255,0.88)",
          boxShadow: "0 0 16px rgba(220,38,38,0.55), 0 3px 10px rgba(0,0,0,0.85)",
          color: "white",
          fontSize: Math.round(badgePx * 0.52),
          fontWeight: 900,
          lineHeight: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transform: `scale(var(--inverse-zoom, ${1 / mapScale}))`,
          transformOrigin: "bottom right",
          cursor: "pointer",
          letterSpacing: "-0.02em",
        }}
      >
        !
      </button>
    </div>
  );
}

// ── StormModal ────────────────────────────────────────────────────────────
// Rendered OUTSIDE the scaled world div so fixed positioning works correctly.

function StormModal({ message, onClose }: { message: string; onClose: () => void }) {
  const tr = useTranslation();
  return <CivicModal title={tr("Storm Warning")} subtitle={tr("Weather & production")} className="civic-notice-modal" onClose={onClose}>
    <div className="civic-notice-body"><p>{tr(message || "A storm is raging over Leilon.")}</p></div>
    <footer className="civic-modal-footer civic-modal-footer-actions"><button type="button" className="civic-filter" onClick={onClose}>{tr("Dismiss")}</button></footer>
  </CivicModal>;
}
