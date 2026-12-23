"use client";

import { useState, useEffect, useRef } from "react";
import nightLights from "@/lib/night-lights.json";
import { buildingStatusLabel, isBuildingClosed } from "@/lib/game-data";
import type { BuildingWithNpcs } from "@/lib/types";

const LEVEL_ORDER = ["ruined", "level_1", "level_2", "level_3"] as const;

/**
 * Returns all sprite URLs to try for a building, highest level first. When
 * `underConstruction` is true, the optional `<id>-building.png` scaffold sprite
 * is tried first; if it's missing the regular level sprites are used as
 * fallbacks via the `onError` chain.
 */
function spriteFallbacks(id: string, level: string, underConstruction = false): string[] {
  const idx = LEVEL_ORDER.indexOf(level as typeof LEVEL_ORDER[number]);
  if (idx < 0) return [];
  const levelSprites = LEVEL_ORDER.slice(0, idx + 1)
    .reverse()
    .map((l) => `/sprites/buildings/${id}-${l}.png`);
  return underConstruction
    ? [`/sprites/buildings/${id}-building.png`, ...levelSprites]
    : levelSprites;
}

const LEVEL_BADGE: Record<string, string> = {
  ruined:  "Ruined",
  level_1: "Lvl I",
  level_2: "Lvl II",
  level_3: "Lvl III",
};

const LEVEL_NAME_COLOR: Record<string, string> = {
  ruined:  "#8b4535",
  level_1: "#d0bc88",
  level_2: "#c8a84b",
  level_3: "#e8c030",
};

const LEVEL_BADGE_COLOR: Record<string, string> = {
  ruined:  "#5a2820",
  level_1: "#8aaa78",
  level_2: "#7a6020",
  level_3: "#a07810",
};

const LEVEL_MEDALLION_BG: Record<string, string> = {
  ruined:  "linear-gradient(135deg, #1a0808 0%, #2d1010 100%)",
  level_1: "linear-gradient(135deg, #0a120a 0%, #1a2a18 100%)",
  level_2: "linear-gradient(135deg, #1a1200 0%, #2d2008 100%)",
  level_3: "linear-gradient(135deg, #1a0e00 0%, #3a2800 100%)",
};

const LEVEL_MEDALLION_BORDER: Record<string, string> = {
  ruined:  "#5a2020",
  level_1: "#3a5a30",
  level_2: "#8b6a30",
  level_3: "#b8901a",
};

// Canonical background map dimensions — coordinates stored in DB are pixels on this canvas
const MAP_W = 4096;
const MAP_H = 2806;

interface BuildingSpotProps {
  building: BuildingWithNpcs;
  onClick: (building: BuildingWithNpcs, rect: DOMRect) => void;
  isSelected: boolean;
  nightMode: boolean;
  snow: boolean;
  concealed?: boolean;
}

export default function BuildingSpot({
  building,
  onClick,
  isSelected,
  nightMode,
  snow,
  concealed = false,
}: BuildingSpotProps) {
  const sprites = spriteFallbacks(building.id, building.level, !!building.upgradeEndDate);
  const [fallback, setFallback] = useState({ primary: "", index: 0 });
  const index = fallback.primary === sprites[0] ? fallback.index : 0;
  const src = sprites[index];
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    // A missing sprite can fail before hydration attaches the error handler.
    const element = image.current;
    if (src && element?.complete && !element.naturalWidth) element.src = src;
  }, [src]);
  const sprite = src?.split("/").pop()?.replace(/\.png$/, "");
  const lit = nightMode && !isBuildingClosed(building) && sprite && nightLights.includes(sprite);

  const spriteH = building.spriteHeight || building.spriteSize;

  return (
    <button
      onClick={(e) => onClick(building, e.currentTarget.getBoundingClientRect())}
      className="absolute group transition-all duration-150"
      style={{
        left:   `${(building.mapX / MAP_W) * 100}%`,
        top:    `${(building.mapY / MAP_H) * 100}%`,
        width:  building.spriteSize,
        height: spriteH,
      }}
      title={concealed ? "???" : building.name}
    >
      {/* Sprite — scales naturally with the world div CSS transform */}
      <div
        className={`
          relative w-full h-full flex items-center justify-center transition-transform duration-150
          ${isSelected ? "scale-110" : "group-hover:scale-105"}
        `}
      >
        {src ? (
          <img
            ref={image}
            src={src}
            alt={building.name}
            onError={() => setFallback({ primary: sprites[0], index: index + 1 })}
            style={{ filter: nightMode ? "brightness(.32) saturate(.65)" : undefined, transition: "filter 1s" }}
            className="w-full h-full object-contain"
            draggable={false}
          />
        ) : (
          <div
            className="flex items-center justify-center w-full h-full rounded-full border-2"
            style={{
              background: LEVEL_MEDALLION_BG[building.level],
              borderColor: LEVEL_MEDALLION_BORDER[building.level],
              boxShadow: "0 2px 8px rgba(0,0,0,0.8)",
            }}
          >
            <BuildingPlaceholder id={building.id} level={building.level} />
          </div>
        )}

        {snow && sprite && (
          <img aria-hidden="true" alt="" draggable={false}
            src={`/sprites/snow/${sprite}.png`}
            style={{ filter: nightMode ? "brightness(.41)" : undefined, transition: "filter 1s" }}
            className="pointer-events-none absolute inset-0 h-full w-full object-contain" />
        )}

        {lit && (
          <img aria-hidden="true" alt="" draggable={false}
            src={`/sprites/lights/${sprite}.png`}
            className="pointer-events-none absolute inset-0 h-full w-full object-contain" />
        )}

        {/* Selection glow */}
        {isSelected && (
          <div
            className="absolute inset-0 rounded-full pointer-events-none"
            style={{ boxShadow: "0 0 0 2px #d4b460, 0 0 14px rgba(212,180,96,0.55)" }}
          />
        )}
      </div>
    </button>
  );
}

/**
 * Name plate rendered as a separate layer so it can sit above the night veil
 * while the sprite stays beneath it. Positioning mirrors BuildingSpot so the
 * label appears at the same on-screen spot.
 */
export function BuildingNameplate({
  building,
  mapScale,
  concealed = false,
}: {
  building: BuildingWithNpcs;
  mapScale: number;
  concealed?: boolean;
}) {
  const spriteH = building.spriteHeight || building.spriteSize;
  return (
    <div
      className="absolute pointer-events-none"
      style={{
        left:   `${(building.mapX / MAP_W) * 100}%`,
        top:    `${(building.mapY / MAP_H) * 100}%`,
        width:  building.spriteSize,
        height: spriteH,
      }}
    >
      <div
        className="absolute flex flex-col items-center px-1.5 py-0.5"
        style={{
          top: "85%",
          left: "50%",
          transform: `translateX(-50%) scale(${1 / mapScale})`,
          transformOrigin: "top center",
          background: building.upgradeEndDate ? "rgba(24, 16, 0, 0.92)" : "rgba(12, 7, 0, 0.85)",
          border: `1px solid ${building.upgradeEndDate ? "rgba(200,160,40,0.55)" : "rgba(200,168,75,0.35)"}`,
          borderRadius: 2,
          whiteSpace: "nowrap",
        }}
      >
        <span
          className="block text-[10px] font-semibold tracking-wide truncate text-center leading-tight"
          style={{
            fontFamily: "var(--font-cinzel), Georgia, serif",
            color: concealed ? "rgba(200,168,75,0.45)" : LEVEL_NAME_COLOR[building.level],
            maxWidth: 92,
          }}
        >
          {concealed ? "???" : building.name}
        </span>
        <span
          className="text-[7px] leading-tight"
          style={{ color: concealed ? "rgba(200,168,75,0.3)" : building.upgradeEndDate ? "#c8a030" : LEVEL_BADGE_COLOR[building.level] }}
        >
          {concealed ? "Level ?" : buildingStatusLabel(building, building.upgradeEndDate ? "⚒ Building…" : LEVEL_BADGE[building.level])}
        </span>
      </div>
    </div>
  );
}

function BuildingPlaceholder({ id, level }: { id: string; level: string }) {
  const icons: Record<string, string> = {
    fishery:          "🐟",
    market:           "⚖️",
    tavern:           "🍺",
    temple:           "⛩️",
    tower_of_talivar: "🗼",
    smithy:           "⚒️",
    barracks:         "🛡️",
    settlers_camp:    "⛺",
    residential:      "🏠",
    aubreys_shoppe:   "✨",
  };

  return (
    <span className={`text-2xl leading-none ${level === "ruined" ? "grayscale opacity-40" : ""}`}>
      {icons[id] ?? "🏛️"}
    </span>
  );
}
