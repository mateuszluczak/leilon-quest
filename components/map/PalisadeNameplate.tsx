"use client";

import { useTranslation } from "@/lib/i18n";

// Canonical background map dimensions — same as BuildingSpot
const MAP_W = 4096;
const MAP_H = 2806;

const PLATE_W = 110; // px in canvas coords; sized so counter-scaling produces a chip similar to building names

const LEVEL_LABEL: Record<number, string> = {
  0: "Ruined",
  1: "Level I",
  2: "Level II",
  3: "Level III",
};

// Mirrors BuildingNameplate's ruined / leveled colour scheme so the palisade
// chip reads as "ruined" when level 0.
const LEVEL_NAME_COLOR: Record<number, string> = {
  0: "#8b4535",
  1: "#d0bc88",
  2: "#c8a84b",
  3: "#f0d484",
};

const LEVEL_BADGE_COLOR: Record<number, string> = {
  0: "#5a2820",
  1: "#8aaa78",
  2: "#c8a84b",
  3: "#f0d484",
};

interface PalisadeNameplateProps {
  immersive: boolean;
  underConstruction?: boolean;
  level: number;
  mapX: number;
  mapY: number;
  mapScale: number;
  onClick: (rect: DOMRect) => void;
}

export default function PalisadeNameplate({ immersive, underConstruction, level, mapX, mapY, mapScale, onClick }: PalisadeNameplateProps) {
  const tr = useTranslation();
  return (
    <div
      className="absolute"
      style={{
        left: `${(mapX / MAP_W) * 100}%`,
        top:  `${(mapY / MAP_H) * 100}%`,
        width: PLATE_W,
      }}
    >
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onClick(e.currentTarget.getBoundingClientRect()); }}
        onMouseDown={(e) => e.stopPropagation()}
        data-counter-scale
        className={`absolute flex flex-col items-center px-1.5 py-0.5 cursor-pointer ${immersive ? "opacity-0 hover:opacity-100 focus-visible:opacity-100" : ""}`}
        style={{
          top: 0,
          left: "50%",
          transform: `translateX(-50%) scale(var(--inverse-zoom, ${1 / mapScale}))`,
          transformOrigin: "top center",
          background: "rgba(12, 7, 0, 0.85)",
          border: `1px solid rgba(200,168,75,0.45)`,
          borderRadius: 2,
          whiteSpace: "nowrap",
        }}
        title={immersive ? undefined : tr("Palisade")}
      >
        <span
          className="block text-[10px] font-semibold tracking-wide truncate text-center leading-tight"
          style={{
            fontFamily: "var(--font-cinzel), Georgia, serif",
            color: LEVEL_NAME_COLOR[level] ?? "#d0bc88",
            maxWidth: 92,
          }}
        >
          {tr("Palisade")}
        </span>
        <span
          className="text-[7px] leading-tight"
          style={{ color: LEVEL_BADGE_COLOR[level] }}
        >
          {underConstruction ? tr("⚒ Building…") : tr(LEVEL_LABEL[level])}
        </span>
      </button>
    </div>
  );
}
