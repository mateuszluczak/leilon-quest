"use client";

import { useTranslation } from "@/lib/i18n";
import { useState, useEffect, useRef } from "react";
import type { AudioScene } from "@/lib/city-audio";
import { useFlicker } from "./useFlicker";
import nightLights from "@/lib/night-lights.json";
import { buildingStatusLabel, isBuildingClosed } from "@/lib/game-data";
import type { BuildingWithNpcs } from "@/lib/types";

import spriteColors from "./sprite-colors.json";
import { spriteFallbacks } from "@/lib/building-sprites";
import { MarketWalker } from "./Walkers";
import ConstructionDust from "./ConstructionDust";
import ChimneySmoke from "./ChimneySmoke";
import FarmCrops from "./FarmCrops";
import MarketFountain from "./MarketFountain";
import TavernOwner from "./TavernOwner";
import FarmGoats from "./FarmGoats";

function SmithAtWork({strike}:{strike:()=>void}) {
  const [resting, setResting] = useState(false);
  const strikesLeft = useRef(0);

  useEffect(() => {
    if (!resting) {
      strikesLeft.current = 8 + Math.floor(Math.random() * 9);
      return;
    }
    const timer = window.setTimeout(() => setResting(false), 8000 + Math.random() * 14000);
    return () => window.clearTimeout(timer);
  }, [resting]);

  if (resting) return null;
  return (
    <>
      <div data-walker="torver" className="torver-smith sprite-outline" onAnimationIteration={event => {
        if (--strikesLeft.current <= 0 && !event.currentTarget.dataset.followed) setResting(true);
      }} />
      <div className="torver-spark" onAnimationStart={strike} onAnimationIteration={strike} />
    </>
  );
}

function BuildingLight({ id, sprite, flicker }: { flicker: boolean; id: string; sprite: string }) {
  const light = useRef<HTMLImageElement | HTMLDivElement>(null);

  useFlicker(light, id === "settlers_camp" || id === "smithy", flicker);

  if (sprite === "tower_of_talivar-ruined") {
    return <div ref={node => { light.current = node; }} aria-hidden="true" className="pointer-events-none absolute inset-0">
      <svg className={flicker ? "talivar-door h-full w-full" : "h-full w-full"} viewBox="0 0 311 657">
        <defs>
          <radialGradient id="talivar-glow">
            <stop stopColor="#ffba58" stopOpacity=".72" />
            <stop offset="1" stopColor="#ff7628" stopOpacity="0" />
          </radialGradient>
          <filter id="talivar-soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5.5" /></filter>
          <linearGradient id="talivar-steps" x2="0" y2="1">
            <stop stopColor="#ffca70" stopOpacity=".63" />
            <stop offset="1" stopColor="#ff9a32" stopOpacity="0" />
          </linearGradient>
        </defs>
        <ellipse cx="134" cy="433" rx="33" ry="48" fill="url(#talivar-glow)" />
        <path d="M128 445V419Q128 411 135 409L137 415V450Z" fill="#ffda85" />
        <path d="M128 445L137 450L151 495L93 484Z" filter="url(#talivar-soft)" fill="url(#talivar-steps)" />
      </svg>
    </div>;
  }
  return <img ref={node => { light.current = node; }} aria-hidden="true" alt="" draggable={false}
    src={`/sprites/lights/${sprite}.png`}
    className="pointer-events-none absolute inset-0 h-full w-full object-contain" />;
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
  assets?:ReadonlySet<string>;
  galioLoft?: React.RefObject<HTMLDivElement | null>;
  scene:AudioScene;
  onHighlight?: (id: string | null) => void;
  ailon?: boolean;
  torver?: boolean;
  brina?: boolean;
  building: BuildingWithNpcs;
  onClick: (building: BuildingWithNpcs, rect: DOMRect) => void;
  isSelected: boolean;
  nightMode: boolean;
  detailed?: boolean;
  animated?: boolean;
  snow: boolean;
  cropStorm?: boolean;
  crops?: "seedlings" | "grain";
  concealed?: boolean;
}

export default function BuildingSpot({
  assets,
  galioLoft,
  scene,
  onHighlight,
  ailon,
  torver,
  brina,
  building,
  onClick,
  isSelected,
  nightMode,
  detailed = true,
  animated = true,
  snow,
  crops,
  cropStorm,
  concealed = false,
}: BuildingSpotProps) {
  const tr = useTranslation();
  const sprites = spriteFallbacks(building.id, building.level, !!building.upgradeEndDate).filter(url=>!assets || assets.has(url));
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
  const tint = sprite && spriteColors[sprite as keyof typeof spriteColors];
  const dayFire = sprite === "smithy-level_1" || sprite === "settlers_camp-level_1";
  const lit = (nightMode || (detailed && dayFire)) && !isBuildingClosed(building) && sprite && nightLights.includes(sprite);

  const spriteH = building.spriteHeight || building.spriteSize;
  // The quay passes the left edge of the fishery halfway down the sprite.
  // Sort just above that crossing so walkers stay in front along the entire pier.
  const depth = building.id === "fishery" ? 0.41 : 0.88;

  return (
    <button
      onClick={(e) => onClick(building, e.currentTarget.getBoundingClientRect())}
      className="pointer-events-auto absolute group transition-all duration-150"
      style={{
        left:   `${(building.mapX / MAP_W) * 100}%`,
        top:    `${(building.mapY / MAP_H) * 100}%`,
        zIndex: Math.round(building.mapY + spriteH * depth),
        width:  building.spriteSize,
        height: spriteH,
      }}
      aria-label={concealed ? "???" : tr(building.name)}
      title={onHighlight ? undefined : concealed ? "???" : tr(building.name)}
      onMouseEnter={() => onHighlight?.(building.id)}
      onMouseLeave={() => onHighlight?.(null)}
      onFocus={e => { if (e.currentTarget.matches(":focus-visible")) onHighlight?.(building.id); }}
      onBlur={() => onHighlight?.(null)}
    >
      {/* Sprite — scales naturally with the world div CSS transform */}
      <div
        className={`
          relative w-full h-full flex items-center justify-center transition-transform duration-150
          ${onHighlight ? "" : isSelected ? "scale-110" : "group-hover:scale-105"}
        `}
      >
        {tint && <svg width="0" height="0" className="absolute" aria-hidden>
          <defs>
            <filter id={`palette-${sprite}`} colorInterpolationFilters="sRGB" x="0%" y="0%" width="100%" height="100%">
              <feColorMatrix values={`${tint[0]} 0 0 0 0  0 ${tint[1]} 0 0 0  0 0 ${tint[2]} 0 0  0 0 0 1 0`} />
            </filter>
          </defs>
        </svg>}
        {src ? (
          <img
            ref={image}
            src={src}
            alt={tr(building.name)}
            onError={() => setFallback({ primary: sprites[0], index: index + 1 })}
            style={{ filter: [tint && `url(#palette-${sprite})`, nightMode && "brightness(.32) saturate(.65)"].filter(Boolean).join(" ") || undefined, transition: "filter 1s" }}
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

        {galioLoft && !concealed && !building.upgradeEndDate && sprite?.startsWith("tower_of_talivar-") && (
          <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 origin-top-left"
            style={{transform:`scale(${Math.min(building.spriteSize/311,spriteH/657)}) translate(-155.5px,-328.5px)`}}>
            <div ref={galioLoft} data-walker="galio" hidden
              className={sprite.endsWith("ruined") ? "galio-loft" : "galio-loft galio-window"} />
          </div>
        )}
        {crops && !snow && !concealed && sprite === "pinchwit_farm-level_1" && (
          <FarmCrops animated={animated} storm={!!cropStorm} ripe={crops === "grain"} night={nightMode} />
        )}
        {snow && sprite && (
          <img aria-hidden="true" alt="" draggable={false}
            src={`/sprites/snow/${sprite}.png`}
            style={{ filter: nightMode ? "brightness(.41)" : undefined, transition: "filter 1s" }}
            className="pointer-events-none absolute inset-0 h-full w-full object-contain" />
        )}

        {detailed && sprite && !concealed && !building.upgradeEndDate && !isBuildingClosed(building) && (
          <ChimneySmoke light={!animated} sprite={sprite} width={building.spriteSize} height={spriteH} night={nightMode} />
        )}
        {ailon && !nightMode && !concealed && !building.upgradeEndDate && !isBuildingClosed(building) && sprite === "tavern-level_1" && (
          <TavernOwner width={building.spriteSize} height={spriteH} />
        )}
        {torver && !nightMode && !concealed && !building.upgradeEndDate && !isBuildingClosed(building) && sprite === "smithy-level_1" && (
          <div aria-hidden="true" className="pointer-events-none absolute origin-top-left"
            style={{ left: "50%", top: "50%", transform: `scale(${Math.min(building.spriteSize / 167, spriteH / 207)})` }}>
            <SmithAtWork strike={() => scene.strike?.("smith", {
              x:building.mapX+building.spriteSize/2,
              y:building.mapY+spriteH/2+54*Math.min(building.spriteSize/167,spriteH/207),
            })} />
          </div>
        )}
        {animated && sprite === "market-level_1" && !concealed && !building.upgradeEndDate && (
          <MarketFountain night={nightMode} />
        )}
        {brina && !nightMode && !concealed && !building.upgradeEndDate && building.level !== "ruined" && sprite === "market-level_1" && (
          <MarketWalker x={building.mapX} y={building.mapY} width={building.spriteSize} height={spriteH} />
        )}
        {sprite === "pinchwit_farm-level_1" && !nightMode && !concealed && (
          <FarmGoats width={building.spriteSize} height={spriteH} />
        )}
        {!concealed && lit && <BuildingLight flicker={detailed} id={building.id} sprite={nightMode ? sprite : `${sprite}-day`} />}

        {animated && building.upgradeEndDate && !concealed && <ConstructionDust id={building.id} night={!!nightMode} />}

        {/* Selection glow */}
        {isSelected && !onHighlight && (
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
  const tr = useTranslation();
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
        data-counter-scale
        className="absolute flex flex-col items-center px-1.5 py-0.5"
        style={{
          top: "85%",
          left: "50%",
          transform: `translateX(-50%) scale(var(--inverse-zoom, ${1 / mapScale}))`,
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
          {concealed ? "???" : tr(building.name)}
        </span>
        <span
          className="text-[7px] leading-tight"
          style={{ color: concealed ? "rgba(200,168,75,0.3)" : building.upgradeEndDate ? "#c8a030" : LEVEL_BADGE_COLOR[building.level] }}
        >
          {concealed ? tr("Level ?") : tr(buildingStatusLabel(building, building.upgradeEndDate ? "⚒ Building…" : LEVEL_BADGE[building.level]))}
        </span>
      </div>
    </div>
  );
}

function BuildingPlaceholder({ id, level }: { id: string; level: string }) {
  const tr = useTranslation();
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
