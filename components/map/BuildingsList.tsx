"use client";

import { Coins, Hammer, Wheat, Users, Home, Heart, Wrench } from "lucide-react";
import type { BuildingWithNpcs, CitySnapshot } from "@/lib/types";
import { LEVEL_LABEL, BUILDING_BLUEPRINTS, type Level } from "@/lib/game-data";

interface BuildingsListProps {
  snapshot: CitySnapshot;
  onBuildingClick: (building: BuildingWithNpcs) => void;
  onPalisadeClick?: () => void;
}

export default function BuildingsList({ snapshot, onBuildingClick, onPalisadeClick }: BuildingsListProps) {
  const { city, buildings, dailyRates, housing, population, mapSettings } = snapshot;
  const hidden = new Set(mapSettings.hiddenBuildings);
  const visible = buildings.filter((b) => !hidden.has(b.id));

  return (
    <div
      className="flex-1 overflow-y-auto bg-stone-950 text-stone-100"
      style={{ paddingBottom: 24 }}
    >
      {/* Stats grid */}
      <div
        className="grid gap-2 px-3 py-3"
        style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}
      >
        <StatTile
          icon={<Coins size={14} />}
          label="Gold"
          value={city.gold}
          delta={dailyRates.gold}
          color="#c8a84b"
        />
        <StatTile
          icon={<Hammer size={14} />}
          label="Materials"
          value={city.materials}
          delta={dailyRates.materials}
          color="#7ab4c8"
        />
        <StatTile
          icon={<Wheat size={14} />}
          label="Food"
          value={city.food}
          delta={dailyRates.food}
          color="#c07a3a"
        />
        <StatTile
          icon={<Users size={14} />}
          label="Citizens"
          value={city.population}
          sub={`${dailyRates.freePopulation} free`}
          color="#7ab47a"
        />
        <StatTile
          icon={<Home size={14} />}
          label="Housing"
          value={Math.min(city.population, housing.capacity)}
          sub={`/${housing.capacity}`}
          subColor={housing.settlers > 0 ? "#c07a3a" : "#7ab47a"}
          color={housing.settlers > 0 ? "#c07a3a" : "#7ab47a"}
        />
        <StatTile
          icon={<Heart size={14} />}
          label="Morale"
          value={`${dailyRates.effectiveMorale >= 0 ? "+" : ""}${dailyRates.effectiveMorale}%`}
          color={dailyRates.effectiveMorale > 0 ? "#6ab46a" : dailyRates.effectiveMorale < 0 ? "#c05050" : "#a0937a"}
        />
      </div>

      {/* Buildings header */}
      <div
        className="flex items-center justify-between px-3 pb-1 pt-2"
        style={{
          fontFamily: "var(--font-cinzel), serif",
          color: "#c8a84b",
          fontSize: 11,
          letterSpacing: "0.18em",
          textTransform: "uppercase",
          opacity: 0.7,
        }}
      >
        <span>Buildings</span>
        <span style={{ color: "#6b5035", fontSize: 10, letterSpacing: "0.12em" }}>
          {visible.length}
        </span>
      </div>

      <div className="flex flex-col gap-2 px-3 pt-1">
        {/* Palisade card */}
        <PalisadeRow level={city.palisadeLevel} onClick={onPalisadeClick} />

        {visible.map((b) => (
          <BuildingRow
            key={b.id}
            building={b}
            concealed={mapSettings.concealedBuildings.includes(b.id)}
            onClick={() => onBuildingClick(b)}
          />
        ))}
      </div>

      {/* Injured note */}
      {population.injured > 0 && (
        <p className="px-3 pt-2 text-[11px] italic text-stone-500">
          {population.injured} citizen{population.injured !== 1 ? "s" : ""} recovering.
        </p>
      )}
    </div>
  );
}

/* ── Stat tile ──────────────────────────────────────────────────── */

function StatTile({
  icon, label, value, delta, sub, color, subColor,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  delta?: number;
  sub?: string;
  color: string;
  subColor?: string;
}) {
  const showDelta = typeof delta === "number" && delta !== 0;
  return (
    <div
      style={{
        background: "rgba(8,5,2,0.7)",
        border: "1px solid rgba(200,168,75,0.18)",
        borderRadius: 4,
        padding: "6px 8px",
        display: "flex",
        flexDirection: "column",
        gap: 2,
        minWidth: 0,
      }}
    >
      <div className="flex items-center gap-1.5" style={{ color, opacity: 0.85 }}>
        {icon}
        <span
          className="truncate"
          style={{
            fontSize: 9,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: "rgba(200,180,140,0.65)",
          }}
        >
          {label}
        </span>
      </div>
      <div className="flex items-baseline gap-1">
        <span
          style={{
            color: "#d8d0c0",
            fontSize: 16,
            fontWeight: 700,
            fontVariantNumeric: "tabular-nums",
            lineHeight: 1,
          }}
        >
          {typeof value === "number" ? value.toLocaleString("en-US") : value}
        </span>
        {sub && (
          <span style={{ color: subColor ?? "rgba(200,180,140,0.55)", fontSize: 11, fontVariantNumeric: "tabular-nums" }}>
            {sub}
          </span>
        )}
      </div>
      {showDelta && (
        <span
          style={{
            color: (delta ?? 0) > 0 ? "#6ab46a" : "#c05050",
            fontSize: 10,
            fontVariantNumeric: "tabular-nums",
            opacity: 0.85,
          }}
        >
          {(delta ?? 0) > 0 ? "+" : ""}{Math.round((delta ?? 0) * 10) / 10}/day
        </span>
      )}
    </div>
  );
}

/* ── Building row ──────────────────────────────────────────────── */

function BuildingRow({
  building,
  concealed,
  onClick,
}: {
  building: BuildingWithNpcs;
  concealed: boolean;
  onClick: () => void;
}) {
  const bp = BUILDING_BLUEPRINTS[building.id];
  const stats = bp?.[building.level as Level];
  const isWorker = (stats?.workersMax ?? 0) > 0;
  const isRuined = building.level === "ruined";
  const underConstruction = !!building.upgradeEndDate;

  const titleColor = concealed
    ? "rgba(200,168,75,0.45)"
    : isRuined
    ? "#a45040"
    : "#d4c090";
  const levelColor = isRuined ? "#8b3020" : underConstruction ? "#c8a030" : "#8aaa78";

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-start gap-3 rounded border px-3 py-2.5 text-left transition active:bg-stone-800/80"
      style={{
        background: "rgba(20,14,7,0.7)",
        borderColor: "rgba(200,168,75,0.18)",
      }}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span
            className="truncate"
            style={{
              fontFamily: "var(--font-cinzel), serif",
              color: titleColor,
              fontSize: 14,
              letterSpacing: "0.04em",
            }}
          >
            {concealed ? "???" : building.name}
          </span>
          <span
            style={{
              fontSize: 9,
              fontWeight: 700,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: levelColor,
            }}
          >
            {concealed ? "Level ?" : LEVEL_LABEL[building.level as Level]}
          </span>
          {underConstruction && (
            <span
              className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-semibold"
              style={{ background: "rgba(160,120,20,0.12)", color: "#c8a030" }}
            >
              <Wrench size={10} /> Building
            </span>
          )}
        </div>

        {!concealed && (
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
            {building.goldPerDay !== 0 && (
              <Pill
                color={building.goldPerDay > 0 ? "#c8a84b" : "#c05050"}
                text={`${building.goldPerDay > 0 ? "+" : ""}${building.goldPerDay}g/day`}
              />
            )}
            {building.matsPerDay !== 0 && (
              <Pill
                color={building.matsPerDay > 0 ? "#7ab4c8" : "#c05050"}
                text={`${building.matsPerDay > 0 ? "+" : ""}${building.matsPerDay}m/day`}
              />
            )}
            {building.foodPerDay !== 0 && (
              <Pill
                color={building.foodPerDay > 0 ? "#c07a3a" : "#c05050"}
                text={`${building.foodPerDay > 0 ? "+" : ""}${building.foodPerDay}f/day`}
              />
            )}
            {isWorker && stats && (
              <Pill
                color="#a0937a"
                text={`${building.workers}/${stats.workersMax} workers`}
              />
            )}
            {!isWorker && building.goldPerDay === 0 && building.matsPerDay === 0 && building.foodPerDay === 0 && !isRuined && (
              <Pill color="#6b5035" text="Civic" />
            )}
            {building.notables.length > 0 && (
              <Pill color="#a08aaa" text={`${building.notables.length} notable${building.notables.length !== 1 ? "s" : ""}`} />
            )}
          </div>
        )}
      </div>
    </button>
  );
}

/* ── Palisade row ──────────────────────────────────────────────── */

const PALISADE_LEVEL_LABEL: Record<number, string> = {
  0: "Ruined",
  1: "Level I",
  2: "Level II",
};

function PalisadeRow({ level, onClick }: { level: number; onClick?: () => void }) {
  const isRuined = level === 0;
  const titleColor = isRuined ? "#a45040" : "#d4c090";
  const levelColor = isRuined ? "#8b3020" : "#8aaa78";
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-start gap-3 rounded border px-3 py-2.5 text-left transition active:bg-stone-800/80"
      style={{ background: "rgba(20,14,7,0.7)", borderColor: "rgba(200,168,75,0.18)" }}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span
            style={{
              fontFamily: "var(--font-cinzel), serif",
              color: titleColor,
              fontSize: 14,
              letterSpacing: "0.04em",
            }}
          >
            Palisade
          </span>
          <span
            style={{
              fontSize: 9,
              fontWeight: 700,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: levelColor,
            }}
          >
            {PALISADE_LEVEL_LABEL[level]}
          </span>
        </div>
        <p className="mt-1 text-[11px] italic text-stone-500">
          Defensive fortification ringing the city.
        </p>
      </div>
    </button>
  );
}

/* ── Pill ──────────────────────────────────────────────────────── */
function Pill({ color, text }: { color: string; text: string }) {
  return (
    <span style={{ color, fontSize: 11, fontVariantNumeric: "tabular-nums" }}>
      {text}
    </span>
  );
}
