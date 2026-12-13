"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import type { BuildingWithNpcs } from "@/lib/types";
import BuildingSpot, { BuildingNameplate } from "./BuildingSpot";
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
  buildings: BuildingWithNpcs[];
  palisadeLevel: number;
  palisadeMapX: number;
  palisadeMapY: number;
  selectedBuildingId: string | null;
  onBuildingClick: (building: BuildingWithNpcs, rect: DOMRect) => void;
  onPalisadeClick?: (rect: DOMRect) => void;
  hiddenBuildings?: string[];
  concealedBuildings?: string[];
  stormActive?: boolean;
  stormMessage?: string;
  nightMode?: boolean;
}

export default function CityMap({
  buildings,
  palisadeLevel,
  palisadeMapX,
  palisadeMapY,
  selectedBuildingId,
  onBuildingClick,
  onPalisadeClick,
  hiddenBuildings = [],
  concealedBuildings = [],
  stormActive = false,
  stormMessage = "",
  nightMode = false,
}: CityMapProps) {
  const [stormModalOpen, setStormModalOpen] = useState(false);
  const [bgError, setBgError] = useState(false);
  const [scale, setScale] = useState(0.3);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const containerRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const lastMouse = useRef({ x: 0, y: 0 });

  // Keep refs in sync so event-handler closures always see current values
  const scaleRef = useRef(scale);
  const offsetRef = useRef(offset);
  scaleRef.current = scale;
  offsetRef.current = offset;

  /** Minimum scale: map fills the container (no exposed background). */
  const getMinScale = useCallback(() => {
    const c = containerRef.current;
    if (!c) return 0.1;
    return Math.max(c.clientWidth / MAP_W, c.clientHeight / MAP_H);
  }, []);

  /**
   * Zoom to newScale, keeping the map point that is under screen point
   * (cx, cy) stationary.
   */
  const zoomAt = useCallback((newScale: number, cx: number, cy: number) => {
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

    setScale(newScale);
    setOffset(clampOffset(newOx, newOy, c.clientWidth, c.clientHeight, MAP_W * newScale, MAP_H * newScale));
  }, []);

  // ── Mouse pan ────────────────────────────────────────────────────────────
  const onMouseDown = useCallback((e: React.MouseEvent) => {
    dragging.current = true;
    lastMouse.current = { x: e.clientX, y: e.clientY };
  }, []);

  const onMouseMove = useCallback((e: React.MouseEvent) => {
    if (!dragging.current) return;
    const dx = e.clientX - lastMouse.current.x;
    const dy = e.clientY - lastMouse.current.y;
    lastMouse.current = { x: e.clientX, y: e.clientY };
    const c = containerRef.current;
    if (!c) return;
    const s = scaleRef.current;
    setOffset((prev) =>
      clampOffset(prev.x + dx, prev.y + dy, c.clientWidth, c.clientHeight, MAP_W * s, MAP_H * s)
    );
  }, []);

  const stopDrag = useCallback(() => { dragging.current = false; }, []);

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

    function onTouchStart(e: TouchEvent) {
      lastTouches.current = Array.from(e.touches);
    }

    function onTouchMove(e: TouchEvent) {
      e.preventDefault();
      const touches = Array.from(e.touches);
      if (!c) return;

      if (touches.length === 1 && lastTouches.current.length >= 1) {
        const dx = touches[0].clientX - lastTouches.current[0].clientX;
        const dy = touches[0].clientY - lastTouches.current[0].clientY;
        const s = scaleRef.current;
        setOffset((prev) =>
          clampOffset(prev.x + dx, prev.y + dy, c.clientWidth, c.clientHeight, MAP_W * s, MAP_H * s)
        );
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

        const minS = Math.max(c.clientWidth / MAP_W, c.clientHeight / MAP_H);
        const newScale = Math.max(minS, Math.min(MAX_SCALE, scaleRef.current * (newDist / prevDist)));

        const rect = c.getBoundingClientRect();
        const cx = (touches[0].clientX + touches[1].clientX) / 2 - rect.left;
        const cy = (touches[0].clientY + touches[1].clientY) / 2 - rect.top;
        zoomAt(newScale, cx, cy);
      }

      lastTouches.current = touches;
    }

    function onTouchEnd(e: TouchEvent) {
      lastTouches.current = Array.from(e.touches);
    }

    c.addEventListener("touchstart", onTouchStart, { passive: false });
    c.addEventListener("touchmove",  onTouchMove,  { passive: false });
    c.addEventListener("touchend",   onTouchEnd,   { passive: false });
    return () => {
      c.removeEventListener("touchstart", onTouchStart);
      c.removeEventListener("touchmove",  onTouchMove);
      c.removeEventListener("touchend",   onTouchEnd);
    };
  }, [zoomAt]);

  // ── Zoom buttons ─────────────────────────────────────────────────────────
  const onZoomButton = useCallback((direction: 1 | -1) => {
    const c = containerRef.current;
    if (!c) return;
    const minS = getMinScale();
    const newScale = Math.max(minS, Math.min(MAX_SCALE, scaleRef.current * (direction > 0 ? 1.4 : 1 / 1.4)));
    zoomAt(newScale, c.clientWidth / 2, c.clientHeight / 2);
  }, [getMinScale, zoomAt]);

  // ── Fit map to container ─────────────────────────────────────────────────
  const fitToContainer = useCallback(() => {
    const c = containerRef.current;
    if (!c) return;
    const fitScale = Math.max(c.clientWidth / MAP_W, c.clientHeight / MAP_H);
    const sx = Math.round((c.clientWidth  - MAP_W * fitScale) / 2);
    const sy = Math.round((c.clientHeight - MAP_H * fitScale) / 2);
    setScale(fitScale);
    setOffset(clampOffset(sx, sy, c.clientWidth, c.clientHeight, MAP_W * fitScale, MAP_H * fitScale));
  }, []);

  // Set correct scale on mount (before image loads) and again when image loads
  useEffect(() => { fitToContainer(); }, [fitToContainer]);

  return (
    <div
      ref={containerRef}
      className="relative flex-1 overflow-hidden bg-stone-950 select-none cursor-grab active:cursor-grabbing"
      style={{ touchAction: "none" }}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={stopDrag}
      onMouseLeave={stopDrag}
    >
      {/* ── Map world ── always MAP_W×MAP_H; buildings use % coords inside */}
      <div
        className="absolute top-0 left-0"
        style={{
          width: MAP_W,
          height: MAP_H,
          transformOrigin: "0 0",
          transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
          willChange: "transform",
        }}
      >
        {!bgError ? (
          <img
            src="/sprites/map-background.webp"
            alt="City of Leilon"
            className="absolute inset-0 h-full w-full"
            draggable={false}
            onLoad={fitToContainer}
            onError={() => setBgError(true)}
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{ background: "radial-gradient(ellipse at 40% 50%, #2d4a1e 0%, #1e3412 30%, #162610 55%, #0f1c0a 100%)" }}
          />
        )}

        {/* Building sprites — sit BELOW the night veil so they're dimmed at night */}
        {buildings
          .filter((b) => !hiddenBuildings.includes(b.id))
          .map((building) => (
            <BuildingSpot
              key={building.id}
              building={building}
              onClick={onBuildingClick}
              isSelected={selectedBuildingId === building.id}
              concealed={concealedBuildings.includes(building.id)}
            />
          ))}

        {stormActive && (
          <StormSprite mapScale={scale} onOpen={() => setStormModalOpen(true)} />
        )}

        {/* Night veil — covers background and sprites; name plates render above it */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-1000 ease-in-out"
          style={{ background: "rgba(5, 15, 55, 0.60)", opacity: nightMode ? 1 : 0 }}
        />

        {/* Building name plates — above the veil so they stay readable at night */}
        {buildings
          .filter((b) => !hiddenBuildings.includes(b.id))
          .map((building) => (
            <BuildingNameplate
              key={building.id}
              building={building}
              mapScale={scale}
              concealed={concealedBuildings.includes(building.id)}
            />
          ))}

        {/* Palisade nameplate — same scaled-world layer as other building labels */}
        <PalisadeNameplate
          level={palisadeLevel}
          mapX={palisadeMapX}
          mapY={palisadeMapY}
          mapScale={scale}
          onClick={(rect) => onPalisadeClick?.(rect)}
        />
      </div>

      {/* ── Storm modal — outside the scaled world so fixed positioning works correctly ── */}
      {stormActive && stormModalOpen && (
        <StormModal message={stormMessage} onClose={() => setStormModalOpen(false)} />
      )}

      {/* ── Zoom controls (fixed over the map, outside the scaled world) ── */}
      <div className="absolute bottom-4 left-4 z-20 flex flex-col gap-1">
        <button
          onClick={() => onZoomButton(1)}
          onMouseDown={(e) => e.stopPropagation()}
          className="flex size-8 items-center justify-center rounded border border-stone-700/60 bg-stone-950/85 text-xl leading-none text-stone-300 transition hover:bg-stone-800 hover:text-white"
          title="Zoom in"
        >
          +
        </button>
        <button
          onClick={() => onZoomButton(-1)}
          onMouseDown={(e) => e.stopPropagation()}
          className="flex size-8 items-center justify-center rounded border border-stone-700/60 bg-stone-950/85 text-xl leading-none text-stone-300 transition hover:bg-stone-800 hover:text-white"
          title="Zoom out"
        >
          −
        </button>
      </div>
    </div>
  );
}

// ── Parchment palette — mirrors BuildingModal ─────────────────────────────
const P = {
  bg:      "radial-gradient(ellipse at 30% 10%, #f8edc8 0%, #f0e0a8 50%, #e4d090 100%)",
  ink:     "#2a1f0e",
  inkFade: "#6b5035",
  gold:    "#c8a84b",
  goldDk:  "#8b6a30",
  leather: "linear-gradient(180deg, #1e130a 0%, #2d1c0e 100%)",
} as const;

// ── StormSprite ───────────────────────────────────────────────────────────
// Rendered inside the scaled world div — scales/pans with buildings.
// Badge is counter-scaled so it always appears the same size on screen.

function StormSprite({ mapScale, onOpen }: { mapScale: number; onOpen: () => void }) {
  const [spriteErr, setSpriteErr] = useState(false);
  const badgePx = 44; // on-screen size in pixels

  return (
    <div className="absolute select-none" style={{ bottom: 0, right: 0, width: STORM_W, height: STORM_H }}>
      {!spriteErr ? (
        <img
          src={STORM_SPRITE}
          alt="Storm"
          draggable={false}
          onError={() => setSpriteErr(true)}
          style={{ width: STORM_W, height: STORM_H, objectFit: "contain", pointerEvents: "none" }}
        />
      ) : (
        <div style={{
          width: STORM_W, height: STORM_H,
          background: "radial-gradient(ellipse at 60% 80%, #0a1a2e 0%, #060e1a 100%)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 120, opacity: 0.6,
        }}>
          ⛈
        </div>
      )}

      {/* Badge — red urgency tone, bottom-right of sprite */}
      <button
        onClick={onOpen}
        onMouseDown={(e) => e.stopPropagation()}
        title="Storm warning"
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
          transform: `scale(${1 / mapScale})`,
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
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40"
        style={{ background: "rgba(0,0,0,0.55)" }}
        onClick={onClose}
      />

      {/* Panel — parchment style matching BuildingModal */}
      <div
        role="dialog"
        aria-modal="true"
        style={{
          position: "fixed",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          width: 320,
          zIndex: 50,
          borderRadius: 3,
          boxShadow: "0 8px 40px rgba(0,0,0,0.75), 0 2px 12px rgba(0,0,0,0.5)",
          border: `1px solid ${P.goldDk}`,
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div style={{
          background: P.leather,
          borderBottom: `1px solid ${P.goldDk}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "10px 14px",
        }}>
          <h2 style={{
            fontFamily: "var(--font-cinzel), serif",
            color: "#d4b460",
            fontSize: "15px",
            letterSpacing: "0.06em",
            margin: 0,
            fontWeight: 600,
          }}>
            Storm Warning
          </h2>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              color: P.gold,
              fontSize: 20,
              lineHeight: 1,
              cursor: "pointer",
              padding: "0 2px",
              opacity: 0.8,
            }}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {/* Body — parchment */}
        <div style={{ background: P.bg, padding: "16px 14px" }}>
          <p style={{
            color: P.ink,
            fontSize: "13px",
            lineHeight: 1.65,
            margin: 0,
            whiteSpace: "pre-wrap",
            fontFamily: "var(--font-cinzel), serif",
          }}>
            {message || "A storm is raging over Leilon."}
          </p>
        </div>

        {/* Footer */}
        <div style={{
          background: P.leather,
          borderTop: `1px solid ${P.goldDk}`,
          padding: "9px 14px",
          display: "flex",
          justifyContent: "flex-end",
        }}>
          <button
            onClick={onClose}
            style={{
              background: "rgba(200,168,75,0.12)",
              border: `1px solid ${P.goldDk}`,
              borderRadius: 3,
              color: P.gold,
              fontSize: 12,
              fontWeight: 600,
              padding: "5px 16px",
              cursor: "pointer",
              letterSpacing: "0.05em",
              fontFamily: "var(--font-cinzel), serif",
            }}
          >
            Dismiss
          </button>
        </div>
      </div>
    </>
  );
}
