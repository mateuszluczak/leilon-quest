"use client";

import { displayRecord } from "@/lib/resource-display";

import QuestText from "@/components/hud/QuestText";
import type { LinkedQuest as Quest } from "@/lib/quest-mentions";
import { recoveryPercent } from "@/lib/traits";
import { burialPenalty, dailyCrewTotals } from "@/lib/resources";

import { guildRequirement, tierOf } from "@/lib/guild";
import { createContext, useContext, useCallback, useEffect, useRef, useState } from "react";
import { useCityUpdate, usePortraitUrl } from "@/lib/sseClient";
import CivicFilter from "@/components/hud/CivicFilter";
import CitizenProfileViewer from "@/components/hud/CitizenProfileViewer";
import CivicHeader from "@/components/hud/CivicHeader";
import { useIsMobile } from "@/lib/useMediaQuery";
import type { BuildingWithNpcs, CitySnapshot } from "@/lib/types";
import type { TownRecord } from "@/lib/schema";
import { BUILDING_BLUEPRINTS, buildingStatusLabel, isBuildingClosed, campEffect, townSafety, countsNotableOutput, usesHelpers, MARKET_RATES, NEXT_LEVEL, builderDiscount, computeUpgradeCost, computeUpgradeDays, type Level } from "@/lib/game-data";
import { formatHarptosDate } from "@/lib/harptos";
import { Lock, CheckCircle2, Hammer, Coins, Wrench, ChevronRight } from "lucide-react";

/* ─── Constants ──────────────────────────────────────────────── */
const LEVEL_LABEL: Record<string, string> = {
  ruined:  "Ruined",
  level_1: "Level I",
  level_2: "Level II",
  level_3: "Level III",
};



const MODAL_W = 340;
const MODAL_GAP = 12; // gap between building and modal

const CITY_LOCK_REASON = "The city is locked. The DM has paused player-side changes.";

// Parchment palette
const P = {
  bg:       "var(--civic-parchment)",
  ink:      "#2a1f0e",
  inkFaded: "#6b5035",
  gold:     "#c8a84b",
  goldDark: "#8b6a30",
  border:   "rgba(139,106,48,0.25)",
  inset:    "rgba(139,106,48,0.06)",
} as const;

function productionPerDay(value: number): string {
  const fixed = value.toFixed(1);
  const rounded = Number(fixed);
  return `${rounded > 0 ? "+" : ""}${rounded === 0 ? "0.0" : fixed}/day`;
}

/* ─── Positioning ────────────────────────────────────────────── */
function calcPosition(
  anchor: DOMRect,
  modalH: number,
): { top: number; left: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pad = 8;
  const effectiveH = Math.min(modalH, vh * 0.72);

  // Horizontal: prefer right side, fall back to left if more room there
  const spaceRight = vw - anchor.right - MODAL_GAP - pad;
  const spaceLeft  = anchor.left - MODAL_GAP - pad;
  const useRight   = spaceRight >= MODAL_W || spaceRight >= spaceLeft;

  const left = useRight
    ? Math.min(anchor.right + MODAL_GAP, vw - MODAL_W - pad)
    : Math.max(pad, anchor.left - MODAL_GAP - MODAL_W);

  // Vertical: top-align with the building, slide up if it would overflow the bottom
  const top = Math.max(pad, Math.min(vh - effectiveH - pad, anchor.top));

  return { top, left };
}

/* ─── Modal shell ────────────────────────────────────────────── */
const BuildingContext = createContext({ guildTier: 0, availableMaterials: 0 });

interface BuildingModalProps {
  guildTier: number;
  availableMaterials: number;
  present: number;
  lastPatrol: number | null;
  gateGuards?: number;
  palisadeLevel: number;
  building: BuildingWithNpcs;
  population?: CitySnapshot["population"];
  buildersCount?: number;
  freeWorkers?: number;
  cityDate?: string;
  /** Name of a building currently under construction, if any. */
  constructionName?: string | null;
  /** When true, player mutations (workers, stash, market) are frozen by the DM. */
  locked?: boolean;
  onClose: () => void;
  /** Required for anchored desktop positioning; omitted on mobile where the modal is full-screen. */
  anchorRect?: DOMRect | null;
  concealed?: boolean;
}

export default function BuildingModal({
  guildTier,
  availableMaterials,
  present,
  lastPatrol,
  gateGuards = 0,
  palisadeLevel,
  building,
  population,
  buildersCount = 0,
  freeWorkers = 0,
  cityDate = "",
  constructionName = null,
  locked = false,
  onClose,
  anchorRect,
  concealed = false,
}: BuildingModalProps) {
  const isMobile = useIsMobile();
  const panelRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  // Measure the panel after first render and compute final position (desktop only)
  useEffect(() => {
    if (isMobile || !anchorRect) return;
    if (panelRef.current) {
      const h = panelRef.current.offsetHeight;
      setPos(calcPosition(anchorRect, h));
    }
  }, [anchorRect, building.id, isMobile]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  const isFishery        = building.id === "fishery";
  const isTemple         = building.id === "temple";
  const isGraveyard      = building.id === "graveyard";
  const isBuildersGuild  = building.id === "builders_guild";
  const isBarracks       = building.id === "barracks";
  const isMarket         = building.id === "market";

  // Mobile = full-screen overlay; desktop = anchored popover.
  const style: React.CSSProperties = isMobile
    ? { position: "fixed", inset: 0, width: "100vw", zIndex: 50 }
    : pos
    ? { position: "fixed", top: pos.top, left: pos.left, width: MODAL_W, zIndex: 50 }
    : { position: "fixed", top: -9999, left: -9999, width: MODAL_W, zIndex: 50, visibility: "hidden" };

  return (
    <>
      {/* Subtle backdrop — clicking outside closes (desktop only; mobile uses the close button) */}
      {!isMobile && (
        <div className="fixed inset-0 z-40" onClick={onClose} />
      )}

      <div
        ref={panelRef}
        className="civic-building-popup"
        role="dialog"
        aria-modal="true"
        style={{
          ...style,
          maxHeight: isMobile ? "100dvh" : "72vh",
          height: isMobile ? "100dvh" : undefined,
          display: "flex",
          flexDirection: "column",
          borderRadius: isMobile ? 0 : "3px",
          boxShadow: isMobile ? "none" : "0 8px 40px rgba(0,0,0,0.75), 0 2px 12px rgba(0,0,0,0.5)",
          border: isMobile ? "none" : `1px solid ${P.goldDark}`,
          overflow: "hidden",
          background: P.bg,
          color: P.ink,
        }}
      >
        <CivicHeader compact title={concealed ? "???" : building.name} register="Building register"
          subtitle={concealed ? "Level ?" : buildingStatusLabel(building, LEVEL_LABEL[building.level])} onClose={onClose} />

        <BuildingContext.Provider value={{ guildTier, availableMaterials }}>
          {isFishery ? (
            <FisheryPanel building={building} buildersCount={buildersCount} freeWorkers={freeWorkers} cityDate={cityDate} locked={locked} />
          ) : isTemple ? (
            <TemplePanel building={building} population={population} buildersCount={buildersCount} freeWorkers={freeWorkers} cityDate={cityDate} locked={locked} />
          ) : isGraveyard ? (
            <GraveyardPanel building={building} buildersCount={buildersCount} freeWorkers={freeWorkers} cityDate={cityDate} locked={locked} />
          ) : isBarracks ? (
            <BarracksPanel present={present} lastPatrol={lastPatrol} gateGuards={gateGuards} palisadeLevel={palisadeLevel} building={building} buildersCount={buildersCount} freeWorkers={freeWorkers} cityDate={cityDate} locked={locked} />
          ) : isMarket ? (
            <MarketPanel building={building} buildersCount={buildersCount} freeWorkers={freeWorkers} cityDate={cityDate} locked={locked} />
          ) : (
            <div style={{ flex: 1, overflowY: "auto", padding: "14px", background: P.bg }}>
              <DefaultContent
                building={building}
                buildersCount={isBuildersGuild ? 0 : buildersCount}
                freeWorkers={freeWorkers}
                cityDate={cityDate}
                workerLockReason={locked ? CITY_LOCK_REASON : null}
                workerDecreaseLockReason={isBuildersGuild && constructionName ? `Builders are locked while ${constructionName} is under construction.` : null}
              />
            </div>
          )}
        </BuildingContext.Provider>
      </div>
    </>
  );
}

/* ─── Default content ────────────────────────────────────────── */
function DefaultContent({ building, buildersCount = 0, freeWorkers = 0, cityDate = "", workerLockReason = null, workerDecreaseLockReason = null }: { building: BuildingWithNpcs; buildersCount?: number; freeWorkers?: number; cityDate?: string; workerLockReason?: string | null; workerDecreaseLockReason?: string | null }) {
  const bp = BUILDING_BLUEPRINTS[building.id];
  const stats = bp?.[building.level as Level];
  const closed = isBuildingClosed(building);
  const isWorkerBuilding = (stats?.workersMax ?? 0) > 0;

  const hasProduction =
    building.goldPerDay !== 0 || building.matsPerDay !== 0 || building.foodPerDay !== 0 || isWorkerBuilding;

  const quest = building.upgradeQuest;
  const questBlocked = quest && quest.status !== "completed";

  // Upgrade cost for next level
  const nextLevel = NEXT_LEVEL[building.level as Level];
  const { guildTier } = useContext(BuildingContext);
  const requirement = nextLevel && guildRequirement(building.id, tierOf(nextLevel), guildTier);
  const baseCost = nextLevel ? bp?.[building.level as Level]?.upgradeCost ?? null : null;
  const finalCost = baseCost && buildersCount > 0 ? computeUpgradeCost(baseCost, buildersCount) : baseCost;
  const discountPct = baseCost && buildersCount > 0
    ? Math.round(builderDiscount(buildersCount) * 100)
    : 0;
  const baseDays = nextLevel ? (bp?.[building.level as Level]?.upgradeDays ?? 0) : 0;
  const finalDays = baseDays > 0 ? computeUpgradeDays(baseDays, buildersCount) : 0;

  // Builders guild: show current discount being provided
  const isBuilderBuilding = building.id === "builders_guild";
  const providedDiscount = isBuilderBuilding
    ? Math.round(builderDiscount(building.effectiveWorkers ?? building.workers) * 100)
    : 0;

  // Construction state
  const underConstruction = !!building.upgradeEndDate;
  const daysRemaining = underConstruction && cityDate
    ? Math.max(0, Math.round((new Date(building.upgradeEndDate!).getTime() - new Date(cityDate).getTime()) / 86400000))
    : null;

  return (
    <div style={{ color: P.ink }}>
      <p style={{ fontSize: "13px", lineHeight: 1.6, fontStyle: "italic", color: P.inkFaded, margin: "0 0 12px" }}>
        {building.id === "settlers_camp"
          ? building.description.replace(/ Can house up to (20|60) citizens at Level I, and 100 at Level II\.$/, "")
          : building.id === "pinchwit_farm"
            ? building.description.replace(" The animals require daily feeding but are occasionally sold at market for a tidy profit.", "")
            : building.description}
      </p>
      {closed && <p style={{ marginBottom: "12px" }}>
        No staff on duty. Production and morale bonuses are paused.
        {building.id === "pinchwit_farm" && building.foodPerDay < 0 && ` The herd still needs ${-building.foodPerDay} food per day.`}
      </p>}
      {!closed && building.id === "pinchwit_farm" && building.level !== "ruined" && (
        <p style={{ marginBottom: "12px" }}>Goat sales earn gold each day. The herd consumes a fixed amount of feed regardless of morale.</p>
      )}
      {building.id === "settlers_camp" && (
        <p style={{ marginBottom: "12px" }}>{campEffect(building.level as Level)}. The camp provides no permanent housing.</p>
      )}

      {/* Under-construction banner */}
      {underConstruction && (
        <div style={{
          marginBottom: "12px",
          borderRadius: "3px",
          border: "1px solid rgba(200,160,40,0.4)",
          background: "rgba(160,120,20,0.08)",
          padding: "10px 12px",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
            <Wrench size={12} color="#8b6a20" />
            <span style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "#8b6a20", fontFamily: "var(--font-cinzel), serif" }}>
              Under Construction
            </span>
          </div>
          <p style={{ fontSize: "12px", color: P.inkFaded, margin: 0, fontStyle: "italic" }}>
            {daysRemaining !== null && daysRemaining > 0
              ? `${daysRemaining} day${daysRemaining !== 1 ? "s" : ""} until complete (${formatHarptosDate(building.upgradeEndDate!)}).`
              : daysRemaining === 0
              ? `Ready to complete — advance time to finish.`
              : `Due: ${formatHarptosDate(building.upgradeEndDate!)}.`
            }
            {building.upgradeBuildersCount != null && building.upgradeBuildersCount > 0 && (
              <span> {building.upgradeBuildersCount} builder{building.upgradeBuildersCount !== 1 ? "s" : ""} at work.</span>
            )}
          </p>
        </div>
      )}

      {building.level !== "ruined" && hasProduction && !underConstruction && (!closed || isWorkerBuilding) && (
        <div style={{ marginBottom: "12px" }}>
          <Section title="Daily Production">
            {/* Flat production / consumption */}
            {!closed && (building.goldPerDay !== 0 || building.matsPerDay !== 0 || building.foodPerDay !== 0) && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: isWorkerBuilding ? "10px" : 0 }}>
                {building.goldPerDay !== 0 && (
                  <ParchStat label="Gold"      value={productionPerDay(building.goldPerDay)} color={building.goldPerDay > 0 ? "#8b6a20" : "#8b3020"} />
                )}
                {building.matsPerDay !== 0 && (
                  <ParchStat label="Materials" value={productionPerDay(building.matsPerDay)} color={building.matsPerDay > 0 ? "#3a6a7a" : "#8b3020"} />
                )}
                {building.foodPerDay !== 0 && (
                  <ParchStat label="Food"      value={productionPerDay(building.foodPerDay)} color={building.foodPerDay > 0 ? "#8b4a18" : "#8b3020"} />
                )}
              </div>
            )}
            {/* Worker section */}
            {isWorkerBuilding && stats && (
              <WorkerSection
                key={`${building.id}-${building.workers}`}
                building={building}
                stats={stats}
                freeWorkers={freeWorkers}
                decreaseLockReason={workerDecreaseLockReason}
                lockReason={workerLockReason}
              />
            )}
          </Section>
        </div>
      )}

      {building.level === "ruined" && (
        <div style={{
          marginBottom: "12px",
          borderRadius: "3px",
          border: "1px solid #8b302060",
          background: "rgba(139,48,32,0.07)",
          padding: "10px 12px",
        }}>
          <p style={{ fontSize: "12px", fontStyle: "italic", color: "#8b3020", margin: 0 }}>
            This building is in ruins. Restore it to unlock its functions.
          </p>
        </div>
      )}

      {/* Quest requirement block */}
      {questBlocked && (
        <div style={{
          marginBottom: "12px",
          borderRadius: "3px",
          border: "1px solid rgba(120,80,20,0.45)",
          background: "rgba(80,50,10,0.07)",
          padding: "10px 12px",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "5px" }}>
            <Lock size={12} color="#8b6a20" />
            <span style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "#8b6a20", fontFamily: "var(--font-cinzel), serif" }}>
              Quest Required
            </span>
          </div>
          <p style={{ fontSize: "12px", color: P.ink, margin: "0 0 4px", fontWeight: 600 }}>
            <QuestText text={quest.title} mentions={quest.mentions?.title} />
          </p>
          <p style={{ fontSize: "11px", color: P.inkFaded, margin: 0, fontStyle: "italic", lineHeight: 1.5 }}>
            <QuestText text={quest.description} mentions={quest.mentions?.description} />
          </p>
        </div>
      )}

      {/* Upgrade cost — only show when not already under construction */}
      {nextLevel && finalCost && !underConstruction && (
        <div style={{ marginBottom: "12px" }}>
          <Section title="Upgrade Cost">
            {requirement && <p style={{ marginBottom: "6px", color: P.ink }}>{requirement}</p>}
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                <Coins size={13} color="#8b6a20" />
                <span style={{ fontSize: "13px", fontWeight: 700, color: "#8b6a20" }}>{finalCost.gold}</span>
                <span style={{ fontSize: "10px", color: P.inkFaded }}>gold</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                <Hammer size={13} color="#3a6a7a" />
                <span style={{ fontSize: "13px", fontWeight: 700, color: "#3a6a7a" }}>{finalCost.materials}</span>
                <span style={{ fontSize: "10px", color: P.inkFaded }}>materials</span>
              </div>
              {finalDays > 0 && (
                <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                  <Wrench size={13} color="#7a6a4a" />
                  <span style={{ fontSize: "13px", fontWeight: 700, color: "#7a6a4a" }}>{finalDays}</span>
                  <span style={{ fontSize: "10px", color: P.inkFaded }}>day{finalDays !== 1 ? "s" : ""}</span>
                </div>
              )}
              {discountPct > 0 && (
                <span style={{
                  fontSize: "10px", fontWeight: 600, color: "#4a7a4a",
                  background: "rgba(74,122,74,0.10)", border: "1px solid rgba(74,122,74,0.25)",
                  borderRadius: "3px", padding: "1px 5px",
                }}>
                  −{discountPct}% builders
                </span>
              )}
            </div>
          </Section>
        </div>
      )}

      {/* Builders guild: show current discount being applied town-wide */}
      {isBuilderBuilding && building.level !== "ruined" && (
        <div style={{ marginBottom: "12px" }}>
          <Section title="Town-Wide Effect">
            <div style={{ display: "flex", alignItems: "center", gap: "7px", padding: "8px 10px", borderRadius: "3px", border: `1px solid ${P.border}`, background: P.inset }}>
              <Wrench size={13} color={P.goldDark} />
              {providedDiscount > 0 ? (
                <span style={{ fontSize: "12px", color: P.ink }}>
                  Currently reducing all upgrade costs by{" "}
                  <strong style={{ color: "#4a7a4a" }}>{providedDiscount}%</strong>
                  {" "}({building.workers} builder{building.workers !== 1 ? "s" : ""} assigned).
                </span>
              ) : (
                <span style={{ fontSize: "12px", fontStyle: "italic", color: P.inkFaded }}>
                  Assign builders to reduce upgrade costs for all buildings.
                </span>
              )}
            </div>
          </Section>
        </div>
      )}

      {building.notables.length > 0 && (
        <Section title="Notable Citizens">
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "8px" }}>
            {building.notables.map((n) => (
              <NpcCard key={n.id} npc={n} />
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

/* ─── Worker section ─────────────────────────────────────────── */
export function WorkerSection({
  building,
  stats,
  freeWorkers = 0,
  decreaseLockReason = null,
  lockReason = null,
}: {
  building: BuildingWithNpcs;
  stats: import("@/lib/game-data").LevelStats;
  freeWorkers?: number;
  /** Blocks the minus button only (e.g. builders pinned during construction). */
  decreaseLockReason?: string | null;
  /** Blocks both buttons (e.g. DM-imposed city lock). */
  lockReason?: string | null;
}) {
  const workerLabel = usesHelpers(building.id) ? "Helpers" : (building.id === "barracks" || building.id === "palisade") ? "Guards" : "Workers";
  const [workers, setWorkers] = useState(building.workers);
  const [saving, setSaving] = useState(false);
  const notableWorkers = building.notableWorkers ?? 0;

  const setW = useCallback(async (n: number) => {
    const clamped = Math.max(0, Math.min(stats.workersMax, n));
    setWorkers(clamped);
    setSaving(true);
    await fetch("/api/buildings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ buildingId: building.id, action: "set_workers", workers: clamped }),
    });
    setSaving(false);
  }, [building.id, stats.workersMax]);

  const { availableMaterials } = useContext(BuildingContext);
  const crew = dailyCrewTotals(building, stats, availableMaterials);

  return (
    <div style={{
      borderRadius: "3px",
      border: `1px solid ${P.border}`,
      background: P.inset,
      padding: "10px 12px",
    }}>
      {/* Worker count row */}
      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}>
        <span style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: P.goldDark, fontFamily: "var(--font-cinzel), serif" }}>
          {workerLabel}
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <button
            aria-label="Remove one worker"
            className="building-worker-stepper"
            onClick={() => setW(workers - 1)}
            disabled={workers === 0 || saving || !!decreaseLockReason || !!lockReason}
            title={lockReason ?? decreaseLockReason ?? undefined}
            style={{
              width: "20px", height: "20px", borderRadius: "3px",
              border: `1px solid ${P.border}`, background: "rgba(139,106,48,0.06)",
              color: P.ink, cursor: (workers === 0 || decreaseLockReason || lockReason) ? "default" : "pointer",
              opacity: (workers === 0 || decreaseLockReason || lockReason) ? 0.3 : 1, fontSize: "13px", lineHeight: 1,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >−</button>
          <span style={{ fontSize: "14px", fontWeight: 700, color: P.ink, minWidth: "32px", textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
            {workers}/{stats.workersMax}
          </span>
          <button
            aria-label="Add one worker"
            className="building-worker-stepper"
            onClick={() => setW(workers + 1)}
            disabled={workers >= stats.workersMax || freeWorkers <= 0 || saving || !!lockReason}
            title={lockReason ?? undefined}
            style={{
              width: "20px", height: "20px", borderRadius: "3px",
              border: `1px solid ${P.border}`, background: "rgba(139,106,48,0.06)",
              color: P.ink, cursor: (workers >= stats.workersMax || freeWorkers <= 0 || lockReason) ? "default" : "pointer",
              opacity: (workers >= stats.workersMax || freeWorkers <= 0 || lockReason) ? 0.3 : 1, fontSize: "13px", lineHeight: 1,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >+</button>
        </div>
        {saving && <span style={{ fontSize: "10px", color: P.inkFaded, fontStyle: "italic" }}>saving…</span>}
      </div>

      {/* Notable workers note */}
      {notableWorkers > 0 && countsNotableOutput(building.id) && (
        <div style={{
          display: "flex", alignItems: "center", gap: "5px",
          marginBottom: "8px",
          padding: "3px 7px",
          borderRadius: "3px",
          background: "rgba(200,168,75,0.10)",
          border: `1px solid rgba(200,168,75,0.25)`,
        }}>
          <span style={{ fontSize: "11px", color: P.goldDark }}>★</span>
          <span style={{ fontSize: "11px", color: P.inkFaded, fontStyle: "italic" }}>
            {notableWorkers} notable {notableWorkers === 1 ? "person" : "persons"} also working — no wage
          </span>
        </div>
      )}

      {stats.materialCostPerWorker && (
        <p style={{ fontSize: "12px", marginBottom: "8px", color: P.ink }}>
          Crafting · Each trained shipwright earns {stats.goldPerWorker} gold using {stats.materialCostPerWorker} materials per day.
          {crew.supplied < 1 && <strong style={{ display: "block", color: "#8b3020" }}>
            {crew.materialsUsed ? "Limited supplies" : "Production paused"} · {crew.materialsUsed} of {crew.materialsNeeded} materials available. Wages still apply.
          </strong>}
        </p>
      )}
      {/* Production and wages */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
        {!!stats.goldPerWorker && (
          <ParchStat label="Gold" value={productionPerDay(crew.gold)} color={crew.gold > 0 ? "#8b6a20" : P.inkFaded} />
        )}
        {crew.foodPerWorker > 0 && (
          <ParchStat label="Food" value={productionPerDay(crew.food)} color={crew.output > 0 ? "#8b4a18" : P.inkFaded} />
        )}
        {stats.materialCostPerWorker && <ParchStat label="Materials used" value={productionPerDay(-crew.materialsUsed)} color="#8b3020" />}
        {crew.matsPerWorker > 0 && (
          <ParchStat label="Materials" value={productionPerDay(crew.materials)} color={crew.output > 0 ? "#3a6a7a" : P.inkFaded} />
        )}
        {crew.wagePerWorker > 0 && (
          <ParchStat label="Wages" value={productionPerDay(-crew.wages)} color={workers > 0 ? "#8b3020" : P.inkFaded} />
        )}
        {crew.output === 0 && (
          <p style={{ width: "100%", fontSize: "11px", fontStyle: "italic", color: P.inkFaded, margin: 0 }}>
            {building.id === "barracks" || building.id === "palisade"
              ? "Post guards to improve town safety."
              : "Assign workers to begin production."
            }
          </p>
        )}
      </div>
    </div>
  );
}

/* ─── Fishery panel ──────────────────────────────────────────── */
type FisheryTab = "overview" | "quests" | "stash";

const FISHERY_TABS: { id: FisheryTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "quests",   label: "Quests"   },
  { id: "stash",    label: "Stash"    },
];

function FisheryPanel({ building, buildersCount = 0, freeWorkers = 0, cityDate = "", locked = false }: { building: BuildingWithNpcs; buildersCount?: number; freeWorkers?: number; cityDate?: string; locked?: boolean }) {
  const [tab, setTab] = useState<FisheryTab>("overview");

  return (
    <>
      <TabBar tabs={FISHERY_TABS} active={tab} onSelect={(id) => setTab(id as FisheryTab)} />
      <div style={{ flex: 1, overflowY: "auto", padding: "14px", background: P.bg }}>
        {tab === "overview" && <DefaultContent building={building} buildersCount={buildersCount} freeWorkers={freeWorkers} cityDate={cityDate} workerLockReason={locked ? CITY_LOCK_REASON : null} />}
        {tab === "quests"   && <QuestBoard />}
        {tab === "stash"    && <StashForm locked={locked} />}
      </div>
    </>
  );
}

/* ─── Temple panel ───────────────────────────────────────────── */
type TempleTab = "overview" | "infirmary";

const TEMPLE_TABS: { id: TempleTab; label: string }[] = [
  { id: "overview",  label: "Overview"  },
  { id: "infirmary", label: "Infirmary" },
];

function TemplePanel({
  building,
  population,
  buildersCount = 0,
  freeWorkers = 0,
  cityDate = "",
  locked = false,
}: {
  building: BuildingWithNpcs;
  population?: CitySnapshot["population"];
  buildersCount?: number;
  freeWorkers?: number;
  cityDate?: string;
  locked?: boolean;
}) {
  const [tab, setTab] = useState<TempleTab>("overview");

  return (
    <>
      <TabBar tabs={TEMPLE_TABS} active={tab} onSelect={(id) => setTab(id as TempleTab)} />
      <div style={{ flex: 1, overflowY: "auto", padding: "14px", background: P.bg }}>
        {tab === "overview"  && <DefaultContent building={building} buildersCount={buildersCount} freeWorkers={freeWorkers} cityDate={cityDate} workerLockReason={locked ? CITY_LOCK_REASON : null} />}
        {tab === "infirmary" && <Infirmary population={population} buildingLevel={building.level} />}
      </div>
    </>
  );
}

/* ─── Graveyard panel ────────────────────────────────────────── */
type DeceasedNpc = {
  id: number;
  name: string;
  role: string | null;
  description: string | null;
  portrait: string | null;
  deceasedDate: string | null;
};

type GraveyardData = {
  totalDeceased: number;
  deceasedNpcs: DeceasedNpc[];
};

type GraveyardTab = "overview" | "graves";
const GRAVEYARD_TABS = [
  { id: "overview", label: "Overview" },
  { id: "graves",   label: "Graves"   },
];

function GraveyardPanel({ building, buildersCount = 0, freeWorkers = 0, cityDate = "", locked = false }: { building: BuildingWithNpcs; buildersCount?: number; freeWorkers?: number; cityDate?: string; locked?: boolean }) {
  const [tab, setTab] = useState<GraveyardTab>("overview");
  const [data, setData] = useState<GraveyardData | null>(null);

  const load = useCallback(() => {
    fetch("/api/graveyard").then((r) => r.json()).then(setData);
  }, []);

  useEffect(() => { load(); }, [load]);
  useCityUpdate(load);

  return (
    <>
      <TabBar tabs={GRAVEYARD_TABS} active={tab} onSelect={(id) => setTab(id as GraveyardTab)} />
      <div style={{ flex: 1, overflowY: "auto", padding: "14px", background: P.bg }}>
        {tab === "overview" && (
          <DefaultContent building={building} buildersCount={buildersCount} freeWorkers={freeWorkers} cityDate={cityDate} workerLockReason={locked ? CITY_LOCK_REASON : null} />
        )}
        {tab === "graves" && (
          <div style={{ color: P.ink }}>
            {/* Total deceased count + grave capacity */}
            {(() => {
              const bp = BUILDING_BLUEPRINTS[building.id];
              const graveCapacity = bp?.[building.level as Level]?.graveCapacity ?? 0;
              const deceased = data?.totalDeceased ?? 0;
              const missing = Math.max(0, deceased - graveCapacity);
              const isFull = missing > 0;
              return (
                <div style={{ marginBottom: "14px" }}>
                  <Section title="Citizens Lost">
                    <div style={{ display: "flex", gap: "10px" }}>
                      <PopStat label="Interred" value={Math.min(deceased, graveCapacity)} color={isFull ? "#8b3020" : "#6b4535"} />
                      {graveCapacity > 0 && (
                        <PopStat label="Grave Slots" value={graveCapacity} color={isFull ? "#8b3020" : P.inkFaded} />
                      )}
                    </div>
                    {isFull && (
                      <div style={{ marginTop: "8px" }}>
                        <p style={{ fontSize: "11px", fontStyle: "italic", color: "#8b3020", margin: "0 0 4px" }}>
                          {missing} without a grave. Expand the graveyard to make room.
                        </p>
                        <p style={{ fontSize: "11px", fontStyle: "italic", color: "#8b3020", margin: 0 }}>
                          −{burialPenalty(missing)} morale · −5 per missing grave, up to −40.
                        </p>
                      </div>
                    )}
                  </Section>
                </div>
              );
            })()}

            {/* Deceased notable NPCs */}
            {data && data.deceasedNpcs.length > 0 && (
              <Section title="Notable Fallen">
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "8px" }}>
                  {data.deceasedNpcs.map((npc) => (
                    <GraveNpcCard key={npc.id} npc={npc} />
                  ))}
                </div>
              </Section>
            )}

            {data && data.deceasedNpcs.length === 0 && (
              <p style={{ fontSize: "12px", fontStyle: "italic", color: P.inkFaded }}>
                No notable citizens have yet been interred here.
              </p>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function GraveNpcCard({ npc }: { npc: DeceasedNpc }) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [err, setErr] = useState(false);
  const portraitUrl = usePortraitUrl(npc.portrait);
  const initials = npc.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  return (<>
    <div style={{
      display: "flex", alignItems: "flex-start", gap: "10px",
      borderRadius: "3px", border: `1px solid ${P.border}`,
      background: "rgba(107,69,53,0.06)", padding: "8px 10px",
      opacity: 0.85,
    }}>
      {(!npc.portrait || err) ? (
        <div style={{
          width: "38px", height: "38px", flexShrink: 0, borderRadius: "50%",
          border: `1px solid rgba(107,69,53,0.4)`, background: "rgba(107,69,53,0.10)",
          color: "#6b4535", fontFamily: "var(--font-cinzel), serif",
          fontSize: "10px", fontWeight: 700,
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          {initials}
        </div>
      ) : (
        <img
          src={portraitUrl!}
          alt={npc.name}
          onError={() => setErr(true)}
          style={{ width: "38px", height: "38px", flexShrink: 0, borderRadius: "50%", border: `1px solid rgba(107,69,53,0.4)`, objectFit: "cover", filter: "grayscale(60%)" }}
        />
      )}
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "6px" }}>
          <button type="button" className="building-notable-name" aria-label={`View profile of ${npc.name}`} onClick={() => setProfileOpen(true)} style={{ fontFamily: "var(--font-cinzel), serif", fontWeight: 700, fontSize: "12px", color: "#4a3020" }}>
            {npc.name}
          </button>
          {npc.role && <span style={{ fontSize: "11px", fontStyle: "italic", color: P.inkFaded }}>{npc.role}</span>}
        </div>
        {npc.deceasedDate && (
          <p style={{ fontSize: "10px", color: "#8b6035", margin: "3px 0 0", fontStyle: "italic" }}>
            Died {formatHarptosDate(npc.deceasedDate)}
          </p>
        )}
        {npc.description && (
          <p style={{ fontSize: "11px", lineHeight: 1.4, color: P.inkFaded, margin: "3px 0 0" }}>{npc.description}</p>
        )}
      </div>
    </div>
    {profileOpen && <CitizenProfileViewer citizenId={npc.id} onClose={() => setProfileOpen(false)} />}
  </>);
}

/* ─── Shared tab bar ─────────────────────────────────────────── */
function TabBar({
  tabs, active, onSelect,
}: {
  tabs: { id: string; label: string }[];
  active: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="civic-building-tabs">
      {tabs.map((t) => <CivicFilter key={t.id} active={active === t.id} onClick={() => onSelect(t.id)}>{t.label}</CivicFilter>)}
    </div>
  );
}

/* ─── Market panel ───────────────────────────────────────────── */
type MarketTab = "overview" | "trade";

const MARKET_TABS: { id: MarketTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "trade",    label: "Trade"    },
];

function MarketPanel({ building, buildersCount = 0, freeWorkers = 0, cityDate = "", locked = false }: { building: BuildingWithNpcs; buildersCount?: number; freeWorkers?: number; cityDate?: string; locked?: boolean }) {
  const [tab, setTab] = useState<MarketTab>("overview");

  return (
    <>
      <TabBar tabs={MARKET_TABS} active={tab} onSelect={(id) => setTab(id as MarketTab)} />
      <div style={{ flex: 1, overflowY: "auto", padding: "14px", background: P.bg }}>
        {tab === "overview" && <DefaultContent building={building} buildersCount={buildersCount} freeWorkers={freeWorkers} cityDate={cityDate} workerLockReason={locked ? CITY_LOCK_REASON : null} />}
        {tab === "trade"    && <MarketTrading building={building} locked={locked} />}
      </div>
    </>
  );
}

type TradeAction = "buy" | "sell";
type TradeResource = "materials" | "food";

function MarketTrading({ building, locked = false }: { building: BuildingWithNpcs; locked?: boolean }) {
  const [resources, setResources] = useState<{ gold: number; materials: number; food: number } | null>(null);
  const [action, setAction]       = useState<TradeAction>("buy");
  const [resource, setResource]   = useState<TradeResource>("materials");
  const [amount, setAmount]       = useState(10);
  const [status, setStatus]       = useState<"idle" | "busy" | "done" | "error">("idle");
  const [msg, setMsg]             = useState("");

  const level = building.level as Level;
  const rate  = MARKET_RATES[level];

  const fetchResources = useCallback(() => {
    fetch("/api/city")
      .then((r) => r.json())
      .then((d) => setResources({ gold: d.city.gold, materials: d.city.materials, food: d.city.food }));
  }, []);

  useEffect(() => { fetchResources(); }, [fetchResources]);
  useCityUpdate(fetchResources);

  if (!rate || level === "ruined") {
    return (
      <div style={{ borderRadius: "3px", border: "1px solid #8b302060", background: "rgba(139,48,32,0.07)", padding: "12px 14px" }}>
        <p style={{ fontSize: "12px", fontStyle: "italic", color: "#8b3020", margin: 0 }}>
          The market is in ruins — no trading is possible.
        </p>
      </div>
    );
  }

  const goldCost  = action === "buy"  ? Math.ceil(amount * rate)   : null;
  const goldYield = action === "sell" ? Math.floor(amount / rate)  : null;

  const canAfford = action === "buy"
    ? (resources?.gold ?? 0) >= (goldCost ?? 0)
    : (goldYield ?? 0) > 0 && (resource === "materials" ? (resources?.materials ?? 0) : (resources?.food ?? 0)) >= amount;

  const adjustAmount = (delta: number) => setAmount((a) => Math.max(1, a + delta));

  async function handleTrade() {
    setStatus("busy");
    setMsg("");
    const res = await fetch("/api/market", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, resource, amount }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatus("done");
      setMsg(action === "buy"
        ? `Bought ${amount} ${resource} for ${goldCost} gold.`
        : `Sold ${amount} ${resource} for ${goldYield} gold.`);
      fetchResources();
    } else {
      setStatus("error");
      setMsg(data.error ?? "Trade failed.");
    }
  }

  const btnBase: React.CSSProperties = {
    border: `1px solid ${P.border}`, borderRadius: "3px",
    background: "rgba(139,106,48,0.06)", color: P.ink,
    padding: "4px 9px", fontSize: "12px", cursor: "pointer",
  };

  const toggleBase: React.CSSProperties = {
    flex: 1, padding: "6px 10px", fontSize: "11px", fontWeight: 700,
    letterSpacing: "0.06em", fontFamily: "var(--font-cinzel), serif",
    border: `1px solid ${P.border}`, cursor: "pointer",
  };

  return (
    <div style={{ color: P.ink }}>
      {/* Current resources */}
      {resources && (
        <div style={{ marginBottom: "14px" }}>
          <Section title="City Treasury">
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <ParchStat label="Gold"      value={resources.gold.toFixed(1)}      color="#8b6a20" />
              <ParchStat label="Materials" value={resources.materials.toFixed(1)} color="#3a6a7a" />
              <ParchStat label="Food"      value={resources.food.toFixed(1)}      color="#8b4a18" />
            </div>
          </Section>
        </div>
      )}

      {/* Exchange rate info */}
      <div style={{ marginBottom: "14px" }}>
        <Section title="Current Rates">
          <div style={{ borderRadius: "3px", border: `1px solid ${P.border}`, background: P.inset, padding: "8px 12px" }}>
            <p style={{ fontSize: "12px", color: P.ink, margin: 0, lineHeight: 1.6 }}>
              <strong>Buy:</strong> {rate} gold per unit of materials or food
            </p>
            <p style={{ fontSize: "12px", color: P.ink, margin: "2px 0 0", lineHeight: 1.6 }}>
              <strong>Sell:</strong> {rate} units per gold received
            </p>
            <p style={{ fontSize: "10px", color: P.inkFaded, margin: "6px 0 0", fontStyle: "italic" }}>
              {level === "level_1" && "A modest trading post. Merchants drive a hard bargain."}
              {level === "level_2" && "A thriving market. Fair deals for established traders."}
              {level === "level_3" && "A prosperous marketplace. Competitive prices and fair exchange."}
            </p>
          </div>
        </Section>
      </div>

      {/* Trade form */}
      <Section title="Trade">
        {/* Buy / Sell toggle */}
        <div style={{ display: "flex", gap: "4px", marginBottom: "10px" }}>
          <button
            onClick={() => { setAction("buy"); setStatus("idle"); setMsg(""); }}
            style={{
              ...toggleBase,
              borderRadius: "3px 0 0 3px",
              background: action === "buy" ? "linear-gradient(180deg, #3d2010 0%, #2a1508 100%)" : "rgba(200,168,75,0.06)",
              color: action === "buy" ? "#d4b460" : P.inkFaded,
              borderColor: action === "buy" ? P.goldDark : `${P.border}`,
            }}
          >
            Buy
          </button>
          <button
            onClick={() => { setAction("sell"); setStatus("idle"); setMsg(""); }}
            style={{
              ...toggleBase,
              borderRadius: "0 3px 3px 0",
              background: action === "sell" ? "linear-gradient(180deg, #3d2010 0%, #2a1508 100%)" : "rgba(200,168,75,0.06)",
              color: action === "sell" ? "#d4b460" : P.inkFaded,
              borderColor: action === "sell" ? P.goldDark : `${P.border}`,
            }}
          >
            Sell
          </button>
        </div>

        {/* Resource toggle */}
        <div style={{ display: "flex", gap: "4px", marginBottom: "10px" }}>
          {(["materials", "food"] as TradeResource[]).map((r) => (
            <button
              key={r}
              onClick={() => { setResource(r); setStatus("idle"); setMsg(""); }}
              style={{
                ...toggleBase,
                borderRadius: "3px",
                background: resource === r ? "rgba(200,168,75,0.12)" : "rgba(200,168,75,0.04)",
                color: resource === r ? P.ink : P.inkFaded,
                borderColor: resource === r ? P.goldDark : `${P.border}`,
                textTransform: "capitalize",
              }}
            >
              {r}
            </button>
          ))}
        </div>

        {/* Amount */}
        <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "12px" }}>
          <span style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: P.goldDark, fontFamily: "var(--font-cinzel), serif", minWidth: "52px" }}>
            Amount
          </span>
          <button onClick={() => adjustAmount(-10)} style={btnBase}>−10</button>
          <button onClick={() => adjustAmount(-1)} style={btnBase}>−1</button>
          <input
            type="number"
            min={1}
            value={amount}
            onChange={(e) => { const v = parseInt(e.target.value); if (!isNaN(v) && v > 0) setAmount(v); }}
            style={{
              width: "56px", textAlign: "center",
              borderRadius: "3px", border: `1px solid ${P.goldDark}90`,
              background: "var(--civic-surface)", color: P.ink,
              padding: "4px 6px", fontSize: "13px", outline: "none",
            }}
          />
          <button onClick={() => adjustAmount(1)}  style={btnBase}>+1</button>
          <button onClick={() => adjustAmount(10)} style={btnBase}>+10</button>
        </div>

        {/* Preview */}
        <div style={{
          borderRadius: "3px", border: `1px solid ${canAfford ? P.border : "#8b302060"}`,
          background: canAfford ? P.inset : "rgba(139,48,32,0.07)",
          padding: "8px 12px", marginBottom: "10px",
        }}>
          {action === "buy" ? (
            <p style={{ fontSize: "13px", color: canAfford ? P.ink : "#8b3020", margin: 0 }}>
              Buy <strong>{amount}</strong> {resource} for{" "}
              <strong style={{ color: "#8b6a20" }}>{goldCost} gold</strong>
              {!canAfford && <span style={{ fontSize: "11px", fontStyle: "italic" }}> — not enough gold</span>}
            </p>
          ) : (
            <p style={{ fontSize: "13px", color: canAfford ? P.ink : "#8b3020", margin: 0 }}>
              Sell <strong>{amount}</strong> {resource} for{" "}
              <strong style={{ color: "#8b6a20" }}>{goldYield} gold</strong>
              {!canAfford && <span style={{ fontSize: "11px", fontStyle: "italic" }}> — not enough {resource}</span>}
              {canAfford && (goldYield ?? 0) === 0 && (
                <span style={{ fontSize: "11px", fontStyle: "italic", color: P.inkFaded }}> — increase amount to yield gold</span>
              )}
            </p>
          )}
        </div>

        {locked && (
          <div style={{ borderRadius: "3px", border: "1px solid #8b302060", background: "rgba(139,48,32,0.10)", padding: "8px 10px", marginBottom: "10px" }}>
            <p style={{ fontSize: "12px", color: "#8b3020", margin: 0 }}>🔒 {CITY_LOCK_REASON}</p>
          </div>
        )}

        {/* Execute */}
        <button
          onClick={handleTrade}
          disabled={!canAfford || status === "busy" || (action === "sell" && (goldYield ?? 0) <= 0) || locked}
          title={locked ? CITY_LOCK_REASON : undefined}
          style={{
            width: "100%",
            background: "linear-gradient(180deg, #3d2010 0%, #2a1508 100%)",
            color: "#d4b460", border: `1px solid ${P.goldDark}`,
            fontFamily: "var(--font-cinzel), serif", fontSize: "12px", fontWeight: 600,
            padding: "7px 14px", borderRadius: "3px", cursor: locked ? "not-allowed" : "pointer",
            opacity: (!canAfford || status === "busy" || (action === "sell" && (goldYield ?? 0) <= 0) || locked) ? 0.4 : 1,
          }}
        >
          {status === "busy"
            ? "Trading…"
            : action === "buy"
            ? `Buy ${amount} ${resource} for ${goldCost}g`
            : `Sell ${amount} ${resource} for ${goldYield}g`}
        </button>

        {/* Result feedback */}
        {msg && (
          <div style={{
            marginTop: "10px", borderRadius: "3px", padding: "8px 10px",
            border: `1px solid ${status === "done" ? "#3a6a3a60" : "#8b302060"}`,
            background: status === "done" ? "rgba(50,100,50,0.08)" : "rgba(139,48,32,0.07)",
          }}>
            <p style={{ fontSize: "12px", color: status === "done" ? "#3a6a3a" : "#8b3020", margin: 0 }}>
              {msg}
            </p>
          </div>
        )}
      </Section>
    </div>
  );
}

/* ─── Barracks panel ─────────────────────────────────────────── */
type BarracksTab = "overview" | "safety";

const BARRACKS_TABS: { id: BarracksTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "safety",   label: "Town Safety" },
];

function BarracksPanel({ present, lastPatrol, gateGuards, palisadeLevel, building, buildersCount = 0, freeWorkers = 0, cityDate = "", locked = false }: { present: number; lastPatrol: number | null; gateGuards: number; palisadeLevel: number; building: BuildingWithNpcs; buildersCount?: number; freeWorkers?: number; cityDate?: string; locked?: boolean }) {
  const [tab, setTab] = useState<BarracksTab>("overview");

  return (
    <>
      <TabBar tabs={BARRACKS_TABS} active={tab} onSelect={(id) => setTab(id as BarracksTab)} />
      <div style={{ flex: 1, overflowY: "auto", padding: "14px", background: P.bg }}>
        {tab === "overview" && <DefaultContent building={building} buildersCount={buildersCount} freeWorkers={freeWorkers} cityDate={cityDate} workerLockReason={locked ? CITY_LOCK_REASON : null} />}
        {tab === "safety"   && <TownSafety present={present} lastPatrol={lastPatrol} building={building} gateGuards={gateGuards} palisadeLevel={palisadeLevel} />}
      </div>
    </>
  );
}

type SafetyTier = {
  label: string;
  color: string;
  borderColor: string;
  bg: string;
  description: string;
};

function getSafetyTier(safetyPct: number): SafetyTier {
  if (safetyPct === 0) return {
    label: "Undefended",
    color: "#8b2a1a",
    borderColor: "rgba(139,42,26,0.45)",
    bg: "rgba(139,42,26,0.07)",
    description: "No guards patrol the streets. Crime runs unchecked and the town is exposed to any threat that ventures near.",
  };
  if (safetyPct <= 20) return {
    label: "Vulnerable",
    color: "#a04a1a",
    borderColor: "rgba(160,74,26,0.45)",
    bg: "rgba(160,74,26,0.07)",
    description: "A token guard presence offers little real deterrent. Organized threats are unlikely to be repelled.",
  };
  if (safetyPct <= 50) return {
    label: "Patrolled",
    color: "#8b6a20",
    borderColor: "rgba(139,106,32,0.45)",
    bg: "rgba(139,106,32,0.07)",
    description: "Regular patrols keep petty crime in check. A determined enemy could still overwhelm the watch.",
  };
  if (safetyPct <= 75) return {
    label: "Guarded",
    color: "#4a7a30",
    borderColor: "rgba(74,122,48,0.45)",
    bg: "rgba(74,122,48,0.07)",
    description: "The town feels secure. Most threats are met with a swift, coordinated response from the watch.",
  };
  if (safetyPct <= 90) return {
    label: "Fortified",
    color: "#2a6a20",
    borderColor: "rgba(42,106,32,0.45)",
    bg: "rgba(42,106,32,0.07)",
    description: "A strong garrison patrols every corner. The streets are safe day and night — few dare cause trouble.",
  };
  return {
    label: "Garrison",
    color: "#1a5a18",
    borderColor: "rgba(26,90,24,0.45)",
    bg: "rgba(26,90,24,0.07)",
    description: "Full garrison strength. A disciplined force capable of repelling serious military threats to the town.",
  };
}

function TownSafety({ building, gateGuards, palisadeLevel, lastPatrol, present }: { present: number; building: BuildingWithNpcs; gateGuards: number; palisadeLevel: number; lastPatrol: number | null }) {
  const { guards, capacity: max, patrol: nextPatrol, palisade, workload } = townSafety(
    building.level as Level, building.workers, palisadeLevel, present, building.upgradeEndDate ? 0 : building.effectiveWorkers, gateGuards,
  );
  const patrol = lastPatrol ?? nextPatrol;
  const total = Math.min(99, patrol + palisade);
  const tier = getSafetyTier(total);

  return (
    <div style={{ color: P.ink }}>
      {/* Safety tier block */}
      <div style={{
        borderRadius: "3px",
        border: `1px solid ${tier.borderColor}`,
        background: tier.bg,
        padding: "12px 14px",
        marginBottom: "14px",
      }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: "10px", marginBottom: "8px" }}>
          <span style={{
            fontFamily: "var(--font-cinzel), serif",
            fontSize: "13px",
            fontWeight: 700,
            letterSpacing: "0.06em",
            color: tier.color,
          }}>
            {tier.label} · {total}%
          </span>
          <span style={{ fontSize: "10px", color: P.inkFaded, fontStyle: "italic" }}>
            {max ? `${guards} of ${max} guards posted` : "Barracks in ruins"}
          </span>
        </div>

        <p style={{ fontSize: "12px", marginBottom: "6px" }}>
          {lastPatrol == null ? "Projected patrol" : "Last watch"} {patrol}% · Palisade +{palisade} points{patrol + palisade > total && " · Capped at 99%"}
        </p>
        {lastPatrol != null && <p style={{ fontSize: "12px", marginBottom: "6px" }}>
          Next watch with current crew · {Math.min(99, nextPatrol + palisade)}% including palisade
        </p>}
        <p style={{ fontSize: "12px", marginBottom: "8px" }}>
          {palisadeLevel >= 2 && `Gate guards ${gateGuards}/4 · `}{present} residents in town · {Math.round(workload * 100)}% patrol workload
        </p>
        {/* Safety bar */}
        <div style={{
          height: "6px",
          borderRadius: "3px",
          background: "rgba(139,106,48,0.15)",
          overflow: "hidden",
          marginBottom: "10px",
        }}>
          <div style={{
            height: "100%",
            width: `${total}%`,
            borderRadius: "3px",
            background: `linear-gradient(90deg, ${tier.color}99, ${tier.color})`,
            transition: "width 0.3s ease",
          }} />
        </div>

        <p style={{ fontSize: "12px", lineHeight: 1.6, color: P.inkFaded, margin: 0, fontStyle: "italic" }}>
          {!patrol && palisade ? "The palisade offers some protection, but no guards patrol the streets." : tier.description}
        </p>
      </div>

      {/* DM note */}
      <div style={{
        borderRadius: "3px",
        border: `1px solid ${P.border}`,
        background: P.inset,
        padding: "10px 12px",
      }}>
        <p style={{ fontSize: "11px", color: P.inkFaded, margin: 0, lineHeight: 1.6 }}>
          <span style={{ fontWeight: 700, fontFamily: "var(--font-cinzel), serif", color: P.goldDark, letterSpacing: "0.06em" }}>
            DM Note —{" "}
          </span>
          Town safety determines how the city responds to crime, threats, and hostile events. Larger populations need more guards for the same coverage. Residents who are away do not count. Guard experience and crew size determine patrol strength when the day ends. Additional guards have diminishing returns. Outcomes are resolved at the table.
        </p>
      </div>
    </div>
  );
}

/* ─── Infirmary ──────────────────────────────────────────────── */
function Infirmary({
  population,
  buildingLevel = "ruined",
}: {
  population?: CitySnapshot["population"];
  buildingLevel?: string;
}) {
  if (!population) {
    return <p style={{ fontSize: "13px", fontStyle: "italic", color: P.inkFaded }}>Population data unavailable.</p>;
  }
  const total = population.healthy + population.injured + population.exhausted;
  const healPct = recoveryPercent(buildingLevel);
  const deathPct = 100 - healPct;

  return (
    <div style={{ color: P.ink }}>
      <p style={{ fontSize: "13px", fontStyle: "italic", color: P.inkFaded, marginBottom: "14px" }}>
        The temple tends to Leilon&apos;s wounded citizens.
      </p>
      <div style={{ display: "flex", gap: "10px", marginBottom: "12px" }}>
        <PopStat label="Healthy" value={population.healthy} color="#3a6a3a" />
        {population.exhausted > 0 && <PopStat label="Exhausted" value={population.exhausted} color="#805519" />}
        <PopStat label="Injured" value={population.injured} color="#8b3020" />
        <PopStat label="Total"   value={total}              color={P.ink}   />
      </div>

      {/* Treatment odds */}
      <div style={{ borderRadius: "3px", border: `1px solid ${P.border}`, background: P.inset, padding: "10px 12px", marginBottom: "10px" }}>
        <p style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: P.goldDark, fontFamily: "var(--font-cinzel), serif", marginBottom: "6px" }}>
          Base Treatment Odds
        </p>
        {buildingLevel === "ruined" ? (
          <p style={{ fontSize: "12px", fontStyle: "italic", color: "#8b3020", margin: 0 }}>
            The temple is in ruins — no treatment is possible.
          </p>
        ) : (
          <div style={{ display: "flex", gap: "16px" }}>
            <div>
              <span style={{ fontSize: "18px", fontWeight: "bold", color: "#3a6a3a", lineHeight: 1 }}>{healPct}%</span>
              <p style={{ fontSize: "10px", color: P.inkFaded, margin: "2px 0 0" }}>recovery</p>
            </div>
            <div>
              <span style={{ fontSize: "18px", fontWeight: "bold", color: "#8b3020", lineHeight: 1 }}>{deathPct}%</span>
              <p style={{ fontSize: "10px", color: P.inkFaded, margin: "2px 0 0" }}>risk of death</p>
            </div>
          </div>
        )}
      </div>

      {population.injured > 0 && buildingLevel !== "ruined" && (
        <div style={{ borderRadius: "3px", border: "1px solid #8b302060", background: "rgba(139,48,32,0.07)", padding: "10px 12px" }}>
          <p style={{ fontSize: "12px", fontStyle: "italic", color: "#8b3020", margin: 0 }}>
            {population.injured} citizen{population.injured !== 1 ? "s are" : " is"} awaiting treatment.
            Outcomes are resolved by the DM.
          </p>
        </div>
      )}
    </div>
  );
}

function PopStat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center",
      borderRadius: "3px", border: `1px solid ${P.border}`, background: P.inset,
      padding: "10px 16px", flex: 1,
    }}>
      <span style={{ fontSize: "20px", fontWeight: "bold", color, lineHeight: 1 }}>{value}</span>
      <span style={{ fontSize: "10px", color: P.inkFaded, marginTop: "3px" }}>{label}</span>
    </div>
  );
}

/* ─── Quest board ────────────────────────────────────────────── */
const QUEST_BADGE: Record<string, { bg: string; color: string; label: string }> = {
  active:    { bg: "rgba(139,48,32,0.10)",  color: "#8b3020", label: "Active"    },
  completed: { bg: "rgba(50,100,50,0.10)",  color: "#3a6a3a", label: "Completed" },
  failed:    { bg: "rgba(80,60,40,0.10)",   color: "#6b5035", label: "Failed"    },
};

function QuestBoard() {
  const [quests, setQuests] = useState<Quest[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/quests");
      const d = await r.json();
      setQuests(d.quests);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useCityUpdate(load);

  if (loading) return <p style={{ fontSize: "13px", fontStyle: "italic", color: P.inkFaded }}>Loading quests…</p>;

  const active    = quests.filter((q) => q.status === "active");
  const completed = quests.filter((q) => q.status === "completed");
  const failed    = quests.filter((q) => q.status === "failed");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <QuestGroup title="Active Quests" quests={active}    emptyText="No active quests." />
      <QuestGroup title="Completed"     quests={completed} emptyText="" dimmed />
      <QuestGroup title="Failed"        quests={failed}    emptyText="" dimmed />
    </div>
  );
}

function QuestGroup({ title, quests, emptyText, dimmed }: {
  title: string; quests: Quest[]; emptyText: string; dimmed?: boolean;
}) {
  if (quests.length === 0 && !emptyText) return null;
  return (
    <Section title={title}>
      {quests.length === 0 ? (
        <p style={{ fontSize: "12px", fontStyle: "italic", color: P.inkFaded }}>{emptyText}</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "8px" }}>
          {quests.map((q) => {
            const badge = QUEST_BADGE[q.status];
            return (
              <div key={q.id} style={{
                borderRadius: "3px", border: `1px solid ${P.border}`, background: P.inset,
                padding: "8px 10px", opacity: dimmed ? 0.6 : 1,
              }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: "7px" }}>
                  <span style={{
                    flexShrink: 0, borderRadius: "3px", padding: "2px 5px",
                    fontSize: "9px", fontWeight: 700, textTransform: "uppercase",
                    background: badge.bg, color: badge.color, marginTop: "1px",
                  }}>
                    {badge.label}
                  </span>
                  <div>
                    <p style={{ fontSize: "12px", fontWeight: 600, color: P.ink, margin: 0 }}><QuestText text={q.title} mentions={q.mentions?.title} /></p>
                    {q.description && <p style={{ fontSize: "11px", color: P.inkFaded, margin: "2px 0 0" }}><QuestText text={q.description} mentions={q.mentions?.description} /></p>}
                    <p style={{ fontSize: "10px", color: `${P.inkFaded}90`, margin: "4px 0 0" }}>{formatHarptosDate(q.dateAdded)}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Section>
  );
}

/* ─── Stash form ─────────────────────────────────────────────── */
function StashForm({ locked = false }: { locked?: boolean }) {
  const [amount, setAmount] = useState(0);
  const [from, setFrom] = useState("");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "done" | "error">("idle");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    const res = await fetch("/api/stash", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount, from, note }),
    });
    if (res.ok) { setStatus("done"); setAmount(0); setFrom(""); setNote(""); }
    else setStatus("error");
  }

  const inputStyle: React.CSSProperties = {
    borderRadius: "3px", border: `1px solid ${P.goldDark}90`,
    background: "var(--civic-surface)", color: P.ink,
    padding: "6px 10px", fontSize: "13px", outline: "none", width: "100%",
  };

  return (
    <div>
      <p style={{ fontSize: "13px", fontStyle: "italic", color: P.inkFaded, marginBottom: "12px" }}>
        Donate gold to the city treasury.
      </p>
      {locked && (
        <div style={{ borderRadius: "3px", border: "1px solid #8b302060", background: "rgba(139,48,32,0.10)", padding: "8px 10px", marginBottom: "10px" }}>
          <p style={{ fontSize: "12px", color: "#8b3020", margin: 0 }}>🔒 {CITY_LOCK_REASON}</p>
        </div>
      )}
      {status === "done" && (
        <div style={{ borderRadius: "3px", border: "1px solid #3a6a3a60", background: "rgba(50,100,50,0.08)", padding: "8px 10px", marginBottom: "10px" }}>
          <p style={{ fontSize: "12px", color: "#3a6a3a", margin: 0 }}>Donation recorded. Thank you, citizen!</p>
        </div>
      )}
      {status === "error" && (
        <div style={{ borderRadius: "3px", border: "1px solid #8b302060", background: "rgba(139,48,32,0.07)", padding: "8px 10px", marginBottom: "10px" }}>
          <p style={{ fontSize: "12px", color: "#8b3020", margin: 0 }}>Something went wrong. Please try again.</p>
        </div>
      )}
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <div>
          <label style={{ display: "block", marginBottom: "4px", fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.12em", fontFamily: "var(--font-cinzel), serif", color: P.goldDark }}>
            Amount (gold)
          </label>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <button type="button" onClick={() => setAmount(Math.max(0, amount - 10))}
              style={{ padding: "4px 8px", fontSize: "12px", border: `1px solid ${P.goldDark}`, borderRadius: "3px", color: P.ink, background: "rgba(200,168,75,0.10)", cursor: "pointer" }}>−10</button>
            <input type="number" min={1} value={amount}
              onChange={(e) => setAmount(Math.max(0, parseInt(e.target.value) || 0))}
              style={{ ...inputStyle, width: "70px", textAlign: "center" }} />
            <button type="button" onClick={() => setAmount(amount + 10)}
              style={{ padding: "4px 8px", fontSize: "12px", border: `1px solid ${P.goldDark}`, borderRadius: "3px", color: P.ink, background: "rgba(200,168,75,0.10)", cursor: "pointer" }}>+10</button>
          </div>
        </div>
        <input type="text" placeholder="Your name (optional)" value={from} onChange={(e) => setFrom(e.target.value)} style={inputStyle} />
        <input type="text" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} style={inputStyle} />
        <button type="submit" disabled={amount <= 0 || status === "submitting" || locked}
          title={locked ? CITY_LOCK_REASON : undefined}
          style={{
            background: "linear-gradient(180deg, #3d2010 0%, #2a1508 100%)",
            color: "#d4b460", border: `1px solid ${P.goldDark}`,
            fontFamily: "var(--font-cinzel), serif", fontSize: "12px", fontWeight: 600,
            padding: "7px 14px", borderRadius: "3px", cursor: locked ? "not-allowed" : "pointer",
            opacity: amount <= 0 || status === "submitting" || locked ? 0.4 : 1,
          }}>
          {status === "submitting" ? "Donating…" : `Donate ${amount} Gold`}
        </button>
      </form>
    </div>
  );
}

/* ─── Public records ─────────────────────────────────────────── */
const RECORD_LABEL: Record<string, string> = {
  upgrade: "Upgrade", resource: "Resource", time_advance: "Time",
  population: "Population", quest: "Quest", stash: "Stash", npc: "NPC",
};

function PublicRecords() {
  const [records, setRecords] = useState<TownRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/records");
      const d = await r.json();
      setRecords(d.records);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useCityUpdate(load);

  if (loading) return <p style={{ fontSize: "13px", fontStyle: "italic", color: P.inkFaded }}>Loading records…</p>;
  if (records.length === 0) return <p style={{ fontSize: "13px", fontStyle: "italic", color: P.inkFaded }}>No records yet.</p>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
      {records.map((r) => (
        <div key={r.id} style={{ borderRadius: "3px", border: `1px solid ${P.goldDark}35`, background: "rgba(200,168,75,0.04)", padding: "8px 10px" }}>
          <p style={{ fontSize: "12px", lineHeight: 1.4, color: P.ink, margin: 0 }}>{displayRecord(r)}</p>
          <div style={{ marginTop: "3px", display: "flex", gap: "6px", fontSize: "10px", color: P.inkFaded }}>
            <span>{RECORD_LABEL[r.type] ?? r.type}</span>
            <span>·</span>
            <span>{formatHarptosDate(r.gameDate)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ─── NPC card ───────────────────────────────────────────────── */
function NpcPortrait({ npc, concealed }: { npc: { name: string; portrait: string | null }; concealed?: boolean }) {
  const [err, setErr] = useState(false);
  const portraitUrl = usePortraitUrl(npc.portrait);
  if (npc.portrait && !concealed && !err) {
    return (
      <img src={portraitUrl!} alt={concealed ? "???" : npc.name} onError={() => setErr(true)}
        style={{ width: "40px", height: "40px", flexShrink: 0, borderRadius: "50%", border: `1px solid ${P.goldDark}`, objectFit: "cover" }} />
    );
  }
  const initials = concealed ? "??" : npc.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div style={{
      width: "40px", height: "40px", flexShrink: 0, borderRadius: "50%",
      border: `1px solid ${P.goldDark}`, background: "rgba(200,168,75,0.12)",
      color: P.goldDark, fontFamily: "var(--font-cinzel), serif",
      fontSize: "11px", fontWeight: 700,
      display: "flex", alignItems: "center", justifyContent: "center",
    }}>
      {initials}
    </div>
  );
}

function NpcCard({ npc }: { npc: { id: number; name: string; npcRole: string | null; description: string | null; portrait: string | null; concealed: number } }) {
  const isConcealed = npc.concealed === 1;
  const [profileOpen, setProfileOpen] = useState(false);
  return <>
    <button type="button" className="building-notable-card" aria-label={`View profile of ${isConcealed ? "???" : npc.name}`} onClick={() => setProfileOpen(true)}>
      <NpcPortrait npc={npc} concealed={isConcealed} />
      <span style={{ minWidth: 0, flex: 1 }}>
        <span style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "6px" }}>
          <span style={{ fontFamily: "var(--font-cinzel), serif", fontWeight: 700, fontSize: "12px", color: P.ink }}>{isConcealed ? "???" : npc.name}</span>
          {!isConcealed && npc.npcRole && <span style={{ fontSize: "11px", fontStyle: "italic", color: P.inkFaded }}>{npc.npcRole}</span>}
        </span>
        {!isConcealed && npc.description && <span style={{ display: "block", fontSize: "11px", lineHeight: 1.4, color: P.inkFaded, margin: "3px 0 0" }}>{npc.description}</span>}
      </span>
      <ChevronRight size={16} aria-hidden="true" />
    </button>
    {profileOpen && <CitizenProfileViewer citizenId={npc.id} onClose={() => setProfileOpen(false)} />}
  </>;
}

/* ─── Shared primitives ──────────────────────────────────────── */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
        <span style={{ flexShrink: 0, fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.14em", fontFamily: "var(--font-cinzel), serif", color: P.goldDark }}>
          {title}
        </span>
        <div style={{ flex: 1, height: "1px", background: `${P.goldDark}40` }} />
      </div>
      {children}
    </div>
  );
}

function ParchStat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "6px 12px", minWidth: "76px", borderRadius: "3px", border: `1px solid ${P.border}`, background: P.inset }}>
      <span style={{ fontSize: "12px", fontWeight: 700, color, lineHeight: 1 }}>{value}</span>
      <span style={{ fontSize: "10px", color: P.inkFaded, marginTop: "3px" }}>{label}</span>
    </div>
  );
}
