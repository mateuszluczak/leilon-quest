"use client";

import { GoldIcon, MaterialsIcon, FoodIcon, PopulationIcon, HousingIcon, MoraleIcon } from "@/components/hud/CityIcons";
import { resourceDisplay } from "@/lib/resource-display";

import { useTranslation } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";
import { debtPenalty } from "@/lib/resources";
import type { City } from "@/lib/schema";
import type { CitySnapshot, DailyRates } from "@/lib/types";
import styles from "./CityHeader.module.css";
import { formatHarptosDate } from "@/lib/harptos";


interface ResourceBarProps {
  city: City;
  dailyRates: DailyRates;
  housing: CitySnapshot["housing"];
  population: { healthy: number; injured: number };
  stormActive?: boolean;
}

export default function ResourceBar({ city, dailyRates, housing, population, stormActive = false }: ResourceBarProps) {
  const tr = useTranslation();
  return (
    <div
      className="city-stats shrink-0 flex items-center justify-center"
      style={{
        height: "50px",
        background: "linear-gradient(180deg, #18120a 0%, #120d07 100%)",
        borderBottom: "1px solid rgba(255,255,255,0.06)",
        boxShadow: "0 2px 12px rgba(0,0,0,0.7)",
        gap: 0,
      }}
    >
      {/* Left: Gold + Materials + Food */}
      <div className={styles.group} style={{ justifyContent: "flex-end", paddingRight: "20px" }}>
        <Stat
          icon={<GoldIcon size={21} />}
          value={city.gold}
          delta={dailyRates.gold}
          label={tr("Gold")}
          color="#c8a84b"
          tooltip={<GoldTooltip rates={dailyRates} />}
        />
        <Stat
          icon={<MaterialsIcon size={21} />}
          value={city.materials}
          delta={dailyRates.materials}
          label={tr("Materials")}
          color="#7ab4c8"
          tooltip={<MaterialsTooltip rates={dailyRates} />}
        />
        <Stat
          icon={<FoodIcon size={21} />}
          value={city.food}
          delta={dailyRates.food}
          label={tr("Food")}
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
        padding: "3px 16px",
        boxShadow: "0 1px 8px rgba(0,0,0,0.5)",
      }}>
        <h1 className={styles.heading}>{tr("City of Leilon")}</h1>
        <p className={styles.date}>{formatHarptosDate(city.currentDate)}</p>
      </div>

      {/* Right: Population + Housing + Morale */}
      <div className={styles.group} style={{ justifyContent: "flex-start", paddingLeft: "20px" }}>
        <PopStat value={city.population} working={dailyRates.working} freePopulation={dailyRates.freePopulation} injured={population.injured} />
        <HousingStat penalty={housing.penalty} capacity={housing.capacity} settlers={housing.settlers} population={housing.present} graveCapacity={housing.graveCapacity} gravePenalty={housing.gravePenalty} />
        <MoraleStat
          baseMorale={city.morale}
          effectiveMorale={dailyRates.effectiveMorale}
          gravePenalty={housing.gravePenalty}
          housingPenalty={housing.penalty}
          buildingBonus={dailyRates.buildingMoraleBonus}
          injuredCount={population.injured}
          debt={debtPenalty(city.gold, city.debtDays)}
          shortage={city.foodShortage}
          stormActive={stormActive}
        />
      </div>
    </div>
  );
}

/* ── Resource tooltips ──────────────────────────────────────────── */

const GREEN = "#94ce8d";
const RED = "#ef8980";
const MUTED = "rgba(200,180,140,0.55)";

function moralePctText(rates: DailyRates) {
  const m = rates.effectiveMorale;
  return m === 0 ? "0%" : m > 0 ? `+${m}%` : `${m}%`;
}

function moraleColor(rates: DailyRates) {
  return rates.effectiveMorale > 0 ? GREEN : rates.effectiveMorale < 0 ? RED : MUTED;
}

function GoldTooltip({ rates }: { rates: DailyRates }) {
  const tr = useTranslation();
  const grossBuildings = rates.goldFromBuildings;
  const afterMorale = rates.gold + rates.wages;
  const moraleDelta = afterMorale - grossBuildings - rates.goldFromWorkers;
  const hasMorale = Math.abs(moraleDelta) > 0.05;
  return (
    <TooltipPanel title={tr("Gold")} desc="Town treasury. Funds construction and upgrades.">
      <TooltipRow label={tr("From buildings")} value={grossBuildings} signed color={grossBuildings >= 0 ? GREEN : RED} />
      {rates.goldFromWorkers > 0 && <TooltipRow label={tr("From workers")} value={rates.goldFromWorkers} signed color={GREEN} />}
      {hasMorale && (
        <TooltipRowStr label={tr(`Morale × ${moralePctText(rates)}`)} value={signed(moraleDelta)} color={moraleColor(rates)} />
      )}
      {hasMorale && (
        <TooltipRow label={tr("After morale")} value={afterMorale} signed color={afterMorale >= 0 ? GREEN : RED} />
      )}
      {rates.wages > 0 && <TooltipRow label={tr("Worker wages")} value={-rates.wages} signed color={RED} />}
      <Divider />
      <TooltipRow label={tr("Net per day")} value={rates.gold} signed color={rates.gold >= 0 ? GREEN : RED} />
    </TooltipPanel>
  );
}

function MaterialsTooltip({ rates }: { rates: DailyRates }) {
  const tr = useTranslation();
  const grossPre = rates.materialsFromBuildings + rates.materialsFromWorkers;
  const moraleDelta = rates.materials + rates.materialsUsed - grossPre;
  const hasMorale = Math.abs(moraleDelta) > 0.05;
  return (
    <TooltipPanel title={tr("Materials")} desc="Building supplies for construction and repairs.">
      {rates.materialsFromBuildings !== 0 && (
        <TooltipRow
          label={tr("From buildings")}
          value={rates.materialsFromBuildings}
          signed
          color={rates.materialsFromBuildings >= 0 ? GREEN : RED}
        />
      )}
      {rates.materialsFromWorkers !== 0 && (
        <TooltipRow label={tr("From workers")} value={rates.materialsFromWorkers} signed color={GREEN} />
      )}
      {hasMorale && (
        <TooltipRowStr label={tr(`Morale × ${moralePctText(rates)}`)} value={signed(moraleDelta)} color={moraleColor(rates)} />
      )}
      <Divider />
      {rates.materialsUsed > 0 && <TooltipRow label={tr("Barge Yard")} value={-rates.materialsUsed} signed color={RED} />}
      <TooltipRow label={tr("Net per day")} value={rates.materials} signed color={rates.materials >= 0 ? GREEN : RED} />
    </TooltipPanel>
  );
}

function FoodTooltip({ rates, population }: { rates: DailyRates; population: number }) {
  const tr = useTranslation();
  const grossPre = rates.foodFromBuildings + rates.foodFromWorkers;
  const moraleDelta = rates.food + rates.foodConsumption - grossPre;
  const hasMorale = Math.abs(moraleDelta) > 0.05;
  return (
    <TooltipPanel
      title={tr("Food")}
      desc="Portions depend on race, age and traits."
    >
      {rates.foodFromBuildings !== 0 && (
        <TooltipRow
          label={tr("From buildings")}
          value={rates.foodFromBuildings}
          signed
          color={rates.foodFromBuildings >= 0 ? GREEN : RED}
        />
      )}
      {rates.foodFromWorkers !== 0 && (
        <TooltipRow
          label={tr("From workers")}
          value={rates.foodFromWorkers}
          signed
          color={rates.foodFromWorkers >= 0 ? GREEN : RED}
        />
      )}
      {hasMorale && (
        <TooltipRowStr label={tr(`Morale × ${moralePctText(rates)}`)} value={signed(moraleDelta)} color={moraleColor(rates)} />
      )}
      <TooltipRowStr label={tr.format("Eaten ({0} pop)", population)} value={`−${rates.foodConsumption}`} color={RED} />
      <Divider />
      <TooltipRow label={tr("Net per day")} value={rates.food} signed color={rates.food >= 0 ? GREEN : RED} />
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
  const tr = useTranslation();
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
        fontSize: "13px",
        fontWeight: 600,
        letterSpacing: "0.08em",
        fontFamily: "var(--font-cinzel), serif",
        marginBottom: 5,
      }}>
        {tr(title)}
      </div>
      <div className={styles.description} style={{ marginBottom: children ? 7 : 0 }}>
        {tr(desc)}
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
  const tr = useTranslation();
  const v = r1(value);
  const text = signed ? (v > 0 ? `+${v}` : `${v}`) : `${v}`;
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "center" }}>
      <span className={styles.description}>{tr(label)}</span>
      <span className={styles.amount} style={{ color }}>{tr(text)}</span>
    </div>
  );
}

function TooltipRowStr({ label, value, color }: { label: string; value: string; color: string }) {
  const tr = useTranslation();
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "center" }}>
      <span className={styles.description}>{tr(label)}</span>
      <span className={styles.amount} style={{ color }}>{tr(value)}</span>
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

function HousingStat({ penalty, capacity, settlers, population, graveCapacity, gravePenalty }: { penalty: number; capacity: number; settlers: number; population: number; graveCapacity: number; gravePenalty: number }) {
  const tr = useTranslation();
  const housed = Math.min(population, capacity);
  const isFull = settlers > 0;
  const color = isFull ? "#c07a3a" : "#7ab47a";

  return (
    <Tooltip content={
      <TooltipPanel title={tr("Housing")} desc="Available lodgings for Leilon's citizens.">
        <TooltipRow label={tr("Capacity")} value={capacity} color="#c8a84b" />
        <TooltipRow label={tr("Housed")} value={housed} color="#7ab47a" />
        {settlers > 0 && <TooltipRow label={tr("Settlers (no home)")} value={settlers} color="#c07a3a" />}
        {settlers > 0 && <TooltipRowStr label={tr("Morale penalty")} value={`−${penalty}`} color="#ef8980" />}
        {graveCapacity > 0 && <TooltipRow label={tr("Grave slots")} value={graveCapacity} color={gravePenalty ? "#ef8980" : "rgba(200,180,140,0.55)"} />}
        {gravePenalty > 0 && <TooltipRowStr label={tr("Morale penalty")} value={`−${gravePenalty}`} color="#ef8980" />}
      </TooltipPanel>
    }>
      <div style={{ display: "flex", alignItems: "center", gap: "5px", cursor: "default" }}>
        <span style={{ color, opacity: 0.9 }}><HousingIcon size={21} /></span>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "1px" }}>
          <span className={styles.value}>
            {housed}/{capacity}
          </span>
          {settlers > 0 && (
            <span className={styles.detail} style={{ color: "#efb374" }}>
              {settlers} {tr("settlers")}
            </span>
          )}
        </div>
      </div>
    </Tooltip>
  );
}

function MoraleStat({ baseMorale, effectiveMorale, gravePenalty, housingPenalty, buildingBonus, injuredCount, debt, shortage, stormActive }: {
  baseMorale: number;
  effectiveMorale: number;
  gravePenalty: number;
  housingPenalty: number;
  buildingBonus: number;
  injuredCount: number;
  debt: number;
  shortage: number;
  stormActive?: boolean;
}) {
  const tr = useTranslation();
  const color = effectiveMorale > 0 ? "#94ce8d" : effectiveMorale < 0 ? "#ef8980" : "#c7b492";
  const iconColor = effectiveMorale > 0 ? "#94ce8d" : effectiveMorale < 0 ? "#ef8980" : "#7a7a6a";
  const displayText = effectiveMorale > 0 ? `+${effectiveMorale}%` : `${effectiveMorale}%`;
  const injuredPenalty = injuredCount * 2;
  const hasModifiers = gravePenalty || housingPenalty > 0 || buildingBonus !== 0 || injuredPenalty > 0 || shortage > 0 || debt > 0 || stormActive;

  return (
    <Tooltip content={
      <TooltipPanel
        title={tr("Morale")}
        desc="Affects all production. Modified automatically by city conditions."
      >
        <TooltipRow label={tr("Base morale")} value={baseMorale} signed color={baseMorale > 0 ? "#94ce8d" : baseMorale < 0 ? "#ef8980" : "rgba(200,180,140,0.55)"} />
        {buildingBonus > 0 && <TooltipRowStr label={tr("Temple / Tavern")} value={`+${buildingBonus}`} color="#94ce8d" />}
        {gravePenalty > 0 && <TooltipRowStr label={tr("Missing graves")} value={`−${gravePenalty}`} color="#ef8980" />}
        {housingPenalty > 0 && <TooltipRowStr label={tr("Housing shortage")} value={`−${housingPenalty}`} color="#ef8980" />}
        {injuredPenalty > 0 && <TooltipRowStr label={tr.format("Injured (×{0})", injuredCount)} value={`−${injuredPenalty}`} color="#ef8980" />}
        {shortage > 0 && <TooltipRowStr label={tr("Missed meals yesterday")} value="−20" color="#ef8980" />}
        {debt > 0 && <TooltipRowStr label={tr("Treasury deficit")} value={`−${debt}`} color="#ef8980" />}
        {stormActive && <TooltipRowStr label={tr("Storm")} value="−20" color="#ef8980" />}
        {hasModifiers && <TooltipRow label={tr("Effective morale")} value={effectiveMorale} signed color={color} />}
        <TooltipRowStr label={tr("Production modifier")} value={effectiveMorale >= 0 ? `+${effectiveMorale}%` : `${effectiveMorale}%`} color={color} />
      </TooltipPanel>
    }>
      <div style={{ display: "flex", alignItems: "center", gap: "5px", cursor: "default" }}>
        <span style={{ color: iconColor, opacity: 0.9 }}><MoraleIcon size={21} /></span>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "1px" }}>
          <span className={styles.value} style={{ color }}>
            {tr(displayText)}
          </span>
          {hasModifiers && (
            <span className={styles.detail}>
              {tr("base")} {baseMorale >= 0 ? "+" : ""}{baseMorale}%
            </span>
          )}
        </div>
      </div>
    </Tooltip>
  );
}

function PopStat({ value, working, freePopulation, injured }: { value: number; working: number; freePopulation: number; injured: number }) {
  const tr = useTranslation();
  const badgeColor = freePopulation > 0 ? "#94ce8d" : "#ef8980";
  // Everyone who isn't an assigned worker, idle workable adult, or injured —
  // i.e. children, elders, homemakers and citizens marked away.
  const offDuty = Math.max(0, value - working - freePopulation - injured);

  return (
    <Tooltip content={
      <TooltipPanel title={tr("Citizens")} desc="Total population of Leilon.">
        <TooltipRow label={tr("Working")}  value={working}      color="#c8a84b" />
        <TooltipRow label={tr("Free")}     value={freePopulation} color={badgeColor} />
        {injured > 0 && <TooltipRow label={tr("Injured")} value={injured} color="#ef8980" />}
        {offDuty > 0 && <TooltipRow label={tr("Off-duty")} value={offDuty} color="rgba(200,180,140,0.55)" />}
      </TooltipPanel>
    }>
      <div style={{ display: "flex", alignItems: "center", gap: "5px", cursor: "default" }}>
        <span style={{ color: "#7ab47a", opacity: 0.9 }}><PopulationIcon size={21} /></span>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "1px" }}>
          <span className={styles.value}>
            {value.toLocaleString(tr("en-US"))}
          </span>
          <span className={styles.detail} style={{ color: badgeColor }}>
            {freePopulation} {tr("free")}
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
  const tr = useTranslation();
  const d = delta === null ? null : r1(delta);
  const deltaColor = d === null ? null : d > 0 ? "#94ce8d" : d < 0 ? "#ef8980" : "#c7b492";
  const deltaText = d === null ? null : d > 0 ? `+${d}` : `${d}`;

  return (
    <Tooltip content={tooltip}>
      <div style={{ display: "flex", alignItems: "center", gap: "5px", cursor: "default" }}>
        <span style={{ color, opacity: 0.9 }}>{icon}</span>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "1px" }}>
          <span className={styles.value}>
            {resourceDisplay(tr.language).number(value)}
          </span>
          {deltaText !== null && (
            <span className={styles.detail} style={{ color: deltaColor! }}>
              {tr(deltaText)}{tr("/day")}
            </span>
          )}
        </div>
      </div>
    </Tooltip>
  );
}
