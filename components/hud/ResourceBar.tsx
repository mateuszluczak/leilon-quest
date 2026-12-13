"use client";

import { useEffect, useRef, useState } from "react";
import type { City } from "@/lib/schema";
import type { DailyRates } from "@/lib/types";
import { formatHarptosDate } from "@/lib/harptos";
import { FOOD_PER_POPULATION } from "@/lib/game-data";
import { Coins, Hammer, Heart, Home, Users, Wheat } from "lucide-react";

interface ResourceBarProps {
  city: City;
  dailyRates: DailyRates;
  housing: { capacity: number; settlers: number; graveCapacity: number; graveyardFull: boolean };
  population: { healthy: number; injured: number };
  stormActive?: boolean;
}

export default function ResourceBar({ city, dailyRates, housing, population, stormActive = false }: ResourceBarProps) {
  return (
    <div
      className="shrink-0 flex items-center justify-center"
      style={{
        height: "50px",
        background: "linear-gradient(180deg, #18120a 0%, #120d07 100%)",
        borderBottom: "1px solid rgba(255,255,255,0.06)",
        boxShadow: "0 2px 12px rgba(0,0,0,0.7)",
        gap: 0,
      }}
    >
      {/* Left: Gold + Materials + Food */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", gap: "20px", justifyContent: "flex-end", paddingRight: "20px" }}>
        <Stat
          icon={<Coins size={16} />}
          value={city.gold}
          delta={dailyRates.gold}
          label="Gold"
          color="#c8a84b"
          tooltip={<GoldTooltip rates={dailyRates} />}
        />
        <Stat
          icon={<Hammer size={16} />}
          value={city.materials}
          delta={dailyRates.materials}
          label="Materials"
          color="#7ab4c8"
          tooltip={<MaterialsTooltip rates={dailyRates} />}
        />
        <Stat
          icon={<Wheat size={16} />}
          value={city.food}
          delta={dailyRates.food}
          label="Food"
          color="#c07a3a"
          tooltip={<FoodTooltip rates={dailyRates} population={city.population} />}
        />
      </div>

      {/* Center: city name + date */}
      <div style={{
        textAlign: "center",
        whiteSpace: "nowrap",
        background: "rgba(8,5,2,0.7)",
        border: "1px solid rgba(200,168,75,0.15)",
        borderRadius: "6px",
        padding: "6px 18px 5px",
        boxShadow: "0 1px 8px rgba(0,0,0,0.5)",
      }}>
        <div style={{
          fontFamily: "var(--font-cinzel), serif",
          color: "#d4c090",
          fontSize: "13px",
          letterSpacing: "0.1em",
          lineHeight: 1.1,
        }}>
          City of Leilon
        </div>
        <div style={{
          color: "rgba(200,168,75,0.45)",
          fontSize: "9px",
          letterSpacing: "0.1em",
          fontStyle: "italic",
          marginTop: "2px",
        }}>
          {formatHarptosDate(city.currentDate)}
        </div>
      </div>

      {/* Right: Population + Housing + Morale */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", gap: "20px", justifyContent: "flex-start", paddingLeft: "20px" }}>
        <PopStat value={city.population} working={dailyRates.working} freePopulation={dailyRates.freePopulation} injured={population.injured} />
        <HousingStat capacity={housing.capacity} settlers={housing.settlers} population={city.population} graveCapacity={housing.graveCapacity} graveyardFull={housing.graveyardFull} />
        <MoraleStat
          baseMorale={city.morale}
          effectiveMorale={dailyRates.effectiveMorale}
          graveyardFull={housing.graveyardFull}
          noHousing={housing.settlers > 0}
          buildingBonus={dailyRates.buildingMoraleBonus}
          injuredCount={population.injured}
          gold={city.gold}
          food={city.food}
          stormActive={stormActive}
        />
      </div>
    </div>
  );
}

/* ── Resource tooltips ──────────────────────────────────────────── */

const GREEN = "#6ab46a";
const RED = "#c05050";
const MUTED = "rgba(200,180,140,0.55)";

function moralePctText(rates: DailyRates) {
  const m = rates.effectiveMorale;
  return m === 0 ? "0%" : m > 0 ? `+${m}%` : `${m}%`;
}

function moraleColor(rates: DailyRates) {
  return rates.effectiveMorale > 0 ? GREEN : rates.effectiveMorale < 0 ? RED : MUTED;
}

function GoldTooltip({ rates }: { rates: DailyRates }) {
  const grossBuildings = rates.goldFromBuildings;
  const moraleDelta = grossBuildings * (rates.moraleMultiplier - 1);
  const afterMorale = grossBuildings * rates.moraleMultiplier;
  const hasMorale = Math.abs(moraleDelta) > 0.05;
  return (
    <TooltipPanel title="Gold" desc="Town treasury. Funds construction and upgrades.">
      <TooltipRow label="From buildings" value={grossBuildings} signed color={grossBuildings >= 0 ? GREEN : RED} />
      {hasMorale && (
        <TooltipRowStr label={`Morale × ${moralePctText(rates)}`} value={signed(moraleDelta)} color={moraleColor(rates)} />
      )}
      {hasMorale && (
        <TooltipRow label="After morale" value={afterMorale} signed color={afterMorale >= 0 ? GREEN : RED} />
      )}
      {rates.wages > 0 && <TooltipRow label="Worker wages" value={-rates.wages} signed color={RED} />}
      <Divider />
      <TooltipRow label="Net per day" value={rates.gold} signed color={rates.gold >= 0 ? GREEN : RED} />
    </TooltipPanel>
  );
}

function MaterialsTooltip({ rates }: { rates: DailyRates }) {
  const grossPre = rates.materialsFromBuildings + rates.materialsFromWorkers;
  const moraleDelta = grossPre * (rates.moraleMultiplier - 1);
  const hasMorale = Math.abs(moraleDelta) > 0.05;
  return (
    <TooltipPanel title="Materials" desc="Building supplies for construction and repairs.">
      {rates.materialsFromBuildings !== 0 && (
        <TooltipRow
          label="From buildings"
          value={rates.materialsFromBuildings}
          signed
          color={rates.materialsFromBuildings >= 0 ? GREEN : RED}
        />
      )}
      {rates.materialsFromWorkers !== 0 && (
        <TooltipRow label="From workers" value={rates.materialsFromWorkers} signed color={GREEN} />
      )}
      {hasMorale && (
        <TooltipRowStr label={`Morale × ${moralePctText(rates)}`} value={signed(moraleDelta)} color={moraleColor(rates)} />
      )}
      <Divider />
      <TooltipRow label="Net per day" value={rates.materials} signed color={rates.materials >= 0 ? GREEN : RED} />
    </TooltipPanel>
  );
}

function FoodTooltip({ rates, population }: { rates: DailyRates; population: number }) {
  const grossPre = rates.foodFromBuildings + rates.foodFromWorkers;
  const moraleDelta = grossPre * (rates.moraleMultiplier - 1);
  const hasMorale = Math.abs(moraleDelta) > 0.05;
  return (
    <TooltipPanel
      title="Food"
      desc={`1 food feeds ${FOOD_PER_POPULATION} citizens per day.`}
    >
      {rates.foodFromBuildings !== 0 && (
        <TooltipRow
          label="From buildings"
          value={rates.foodFromBuildings}
          signed
          color={rates.foodFromBuildings >= 0 ? GREEN : RED}
        />
      )}
      {rates.foodFromWorkers !== 0 && (
        <TooltipRow
          label="From workers"
          value={rates.foodFromWorkers}
          signed
          color={rates.foodFromWorkers >= 0 ? GREEN : RED}
        />
      )}
      {hasMorale && (
        <TooltipRowStr label={`Morale × ${moralePctText(rates)}`} value={signed(moraleDelta)} color={moraleColor(rates)} />
      )}
      <TooltipRowStr label={`Eaten (${population} pop)`} value={`−${rates.foodConsumption}`} color={RED} />
      <Divider />
      <TooltipRow label="Net per day" value={rates.food} signed color={rates.food >= 0 ? GREEN : RED} />
    </TooltipPanel>
  );
}

function signed(v: number): string {
  const r = Math.round(v * 10) / 10;
  return r > 0 ? `+${r}` : `${r}`;
}

function Divider() {
  return <div style={{ borderTop: "1px solid rgba(200,168,75,0.18)", margin: "2px 0" }} />;
}

/* ── Tooltip primitives ──────────────────────────────────────────── */

function TooltipPanel({ title, desc, children }: { title: string; desc: string; children?: React.ReactNode }) {
  return (
    <div style={{
      background: "linear-gradient(180deg, #1e150a 0%, #130e07 100%)",
      border: "1px solid rgba(200,168,75,0.35)",
      borderRadius: 4,
      padding: "9px 13px",
      minWidth: 160,
      boxShadow: "0 6px 24px rgba(0,0,0,0.85)",
      whiteSpace: "nowrap",
    }}>
      <div style={{
        color: "#c8a84b",
        fontSize: "10px",
        fontWeight: 700,
        letterSpacing: "0.08em",
        fontFamily: "var(--font-cinzel), serif",
        marginBottom: 5,
      }}>
        {title}
      </div>
      <div style={{ color: "rgba(200,180,140,0.65)", fontSize: "9px", letterSpacing: "0.02em", marginBottom: children ? 7 : 0, lineHeight: 1.4 }}>
        {desc}
      </div>
      {children && (
        <div style={{ borderTop: "1px solid rgba(200,168,75,0.15)", paddingTop: 6, display: "flex", flexDirection: "column", gap: 3 }}>
          {children}
        </div>
      )}
    </div>
  );
}

function r1(n: number): number { return Math.round(n * 10) / 10; }

function TooltipRow({ label, value, signed, color }: { label: string; value: number; signed?: boolean; color: string }) {
  const v = r1(value);
  const text = signed ? (v > 0 ? `+${v}` : `${v}`) : `${v}`;
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "center" }}>
      <span style={{ color: "rgba(200,180,140,0.55)", fontSize: "9px", letterSpacing: "0.02em" }}>{label}</span>
      <span style={{ color, fontSize: "10px", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{text}</span>
    </div>
  );
}

function TooltipRowStr({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "center" }}>
      <span style={{ color: "rgba(200,180,140,0.55)", fontSize: "9px", letterSpacing: "0.02em" }}>{label}</span>
      <span style={{ color, fontSize: "10px", fontWeight: 700 }}>{value}</span>
    </div>
  );
}

function Tooltip({ children, content }: { children: React.ReactNode; content: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleTouchOutside(e: TouchEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("touchstart", handleTouchOutside);
    return () => document.removeEventListener("touchstart", handleTouchOutside);
  }, [open]);

  return (
    <div
      ref={ref}
      className="relative"
      style={{ display: "flex", alignItems: "center" }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onTouchStart={(e) => { e.stopPropagation(); setOpen((v) => !v); }}
    >
      {children}
      <div
        className="absolute top-full left-1/2 -translate-x-1/2 mt-2 pointer-events-none transition-opacity duration-150"
        style={{ zIndex: 100, opacity: open ? 1 : 0 }}
      >
        {content}
      </div>
    </div>
  );
}

/* ── Stat components ─────────────────────────────────────────────── */

function HousingStat({ capacity, settlers, population, graveCapacity, graveyardFull }: { capacity: number; settlers: number; population: number; graveCapacity: number; graveyardFull?: boolean }) {
  const housed = Math.min(population, capacity);
  const isFull = settlers > 0;
  const color = isFull ? "#c07a3a" : "#7ab47a";

  return (
    <Tooltip content={
      <TooltipPanel title="Housing" desc="Available lodgings for Leilon's citizens.">
        <TooltipRow label="Capacity" value={capacity} color="#c8a84b" />
        <TooltipRow label="Housed" value={housed} color="#7ab47a" />
        {settlers > 0 && <TooltipRow label="Settlers (no home)" value={settlers} color="#c07a3a" />}
        {settlers > 0 && <TooltipRowStr label="Morale penalty" value="−20" color="#c05050" />}
        {graveCapacity > 0 && <TooltipRow label="Grave slots" value={graveCapacity} color={graveyardFull ? "#c05050" : "rgba(200,180,140,0.55)"} />}
        {graveyardFull && <TooltipRowStr label="Morale penalty" value="−40" color="#c05050" />}
      </TooltipPanel>
    }>
      <div style={{ display: "flex", alignItems: "center", gap: "5px", cursor: "default" }}>
        <span style={{ color, opacity: 0.9 }}><Home size={16} /></span>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "1px" }}>
          <span style={{ color: "#d8d0c0", fontSize: "13px", fontWeight: 600, letterSpacing: "0.02em", fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>
            {housed}/{capacity}
          </span>
          {settlers > 0 && (
            <span style={{ color: "#c07a3a", fontSize: "8px", fontWeight: 600, fontVariantNumeric: "tabular-nums", lineHeight: 1, letterSpacing: "0.02em", opacity: 0.8 }}>
              {settlers} settlers
            </span>
          )}
        </div>
      </div>
    </Tooltip>
  );
}

function MoraleStat({ baseMorale, effectiveMorale, graveyardFull, noHousing, buildingBonus, injuredCount, gold, food, stormActive }: {
  baseMorale: number;
  effectiveMorale: number;
  graveyardFull: boolean;
  noHousing: boolean;
  buildingBonus: number;
  injuredCount: number;
  gold: number;
  food: number;
  stormActive?: boolean;
}) {
  const color = effectiveMorale > 0 ? "#6ab46a" : effectiveMorale < 0 ? "#c05050" : "rgba(200,180,140,0.4)";
  const iconColor = effectiveMorale > 0 ? "#6ab46a" : effectiveMorale < 0 ? "#c05050" : "#7a7a6a";
  const displayText = effectiveMorale > 0 ? `+${effectiveMorale}%` : `${effectiveMorale}%`;
  const injuredPenalty = injuredCount * 2;
  const hasModifiers = graveyardFull || noHousing || buildingBonus !== 0 || injuredPenalty > 0 || food < 0 || gold < 0 || stormActive;

  return (
    <Tooltip content={
      <TooltipPanel
        title="Morale"
        desc="Affects all production. Modified automatically by city conditions."
      >
        <TooltipRow label="Base morale" value={baseMorale} signed color={baseMorale > 0 ? "#6ab46a" : baseMorale < 0 ? "#c05050" : "rgba(200,180,140,0.55)"} />
        {buildingBonus > 0 && <TooltipRowStr label="Temple / Tavern" value={`+${buildingBonus}`} color="#6ab46a" />}
        {graveyardFull && <TooltipRowStr label="Graveyard full" value="−40" color="#c05050" />}
        {noHousing && <TooltipRowStr label="No housing" value="−20" color="#c05050" />}
        {injuredPenalty > 0 && <TooltipRowStr label={`Injured (×${injuredCount})`} value={`−${injuredPenalty}`} color="#c05050" />}
        {food < 0 && <TooltipRowStr label="Food shortage" value="−20" color="#c05050" />}
        {gold < 0 && <TooltipRowStr label="Treasury deficit" value="−10" color="#c05050" />}
        {stormActive && <TooltipRowStr label="Storm" value="−20" color="#c05050" />}
        {hasModifiers && <TooltipRow label="Effective morale" value={effectiveMorale} signed color={color} />}
        <TooltipRowStr label="Production modifier" value={effectiveMorale >= 0 ? `+${effectiveMorale}%` : `${effectiveMorale}%`} color={color} />
      </TooltipPanel>
    }>
      <div style={{ display: "flex", alignItems: "center", gap: "5px", cursor: "default" }}>
        <span style={{ color: iconColor, opacity: 0.9 }}><Heart size={16} /></span>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "1px" }}>
          <span style={{ color, fontSize: "13px", fontWeight: 600, letterSpacing: "0.02em", fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>
            {displayText}
          </span>
          {hasModifiers && (
            <span style={{ color: "rgba(200,180,140,0.45)", fontSize: "8px", fontWeight: 600, fontVariantNumeric: "tabular-nums", lineHeight: 1, letterSpacing: "0.02em", opacity: 0.8 }}>
              base {baseMorale >= 0 ? "+" : ""}{baseMorale}%
            </span>
          )}
        </div>
      </div>
    </Tooltip>
  );
}

function PopStat({ value, working, freePopulation, injured }: { value: number; working: number; freePopulation: number; injured: number }) {
  const badgeColor = freePopulation > 0 ? "#6ab46a" : "#c05050";
  // Everyone who isn't an assigned worker, idle workable adult, or injured —
  // i.e. children, elders, homemakers and citizens marked away.
  const offDuty = Math.max(0, value - working - freePopulation - injured);

  return (
    <Tooltip content={
      <TooltipPanel title="Citizens" desc="Total population of Leilon.">
        <TooltipRow label="Working"  value={working}      color="#c8a84b" />
        <TooltipRow label="Free"     value={freePopulation} color={badgeColor} />
        {injured > 0 && <TooltipRow label="Injured" value={injured} color="#c05050" />}
        {offDuty > 0 && <TooltipRow label="Off-duty" value={offDuty} color="rgba(200,180,140,0.55)" />}
      </TooltipPanel>
    }>
      <div style={{ display: "flex", alignItems: "center", gap: "5px", cursor: "default" }}>
        <span style={{ color: "#7ab47a", opacity: 0.9 }}><Users size={16} /></span>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "1px" }}>
          <span style={{ color: "#d8d0c0", fontSize: "13px", fontWeight: 600, letterSpacing: "0.02em", fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>
            {value.toLocaleString("en-US")}
          </span>
          <span style={{ color: badgeColor, fontSize: "8px", fontWeight: 600, fontVariantNumeric: "tabular-nums", lineHeight: 1, letterSpacing: "0.02em", opacity: 0.8 }}>
            {freePopulation} free
          </span>
        </div>
      </div>
    </Tooltip>
  );
}

function Stat({
  icon, value, delta, label, color, tooltip,
}: {
  icon: React.ReactNode;
  value: number;
  delta: number | null;
  label: string;
  color: string;
  tooltip: React.ReactNode;
}) {
  const d = delta === null ? null : r1(delta);
  const deltaColor = d === null ? null : d > 0 ? "#6ab46a" : d < 0 ? "#c05050" : "rgba(200,180,140,0.4)";
  const deltaText = d === null ? null : d > 0 ? `+${d}` : `${d}`;

  return (
    <Tooltip content={tooltip}>
      <div style={{ display: "flex", alignItems: "center", gap: "5px", cursor: "default" }}>
        <span style={{ color, opacity: 0.9 }}>{icon}</span>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "1px" }}>
          <span style={{
            color: "#d8d0c0",
            fontSize: "13px",
            fontWeight: 600,
            letterSpacing: "0.02em",
            fontVariantNumeric: "tabular-nums",
            lineHeight: 1,
          }}>
            {value.toLocaleString("en-US")}
          </span>
          {deltaText !== null && (
            <span style={{
              color: deltaColor!,
              fontSize: "8px",
              fontWeight: 600,
              fontVariantNumeric: "tabular-nums",
              lineHeight: 1,
              letterSpacing: "0.02em",
              opacity: 0.8,
            }}>
              {deltaText}/day
            </span>
          )}
        </div>
      </div>
    </Tooltip>
  );
}
