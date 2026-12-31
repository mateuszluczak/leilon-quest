"use client";
import { GoldIcon, MaterialsIcon, DaysIcon } from "@/components/hud/CityIcons";
import { useTranslation } from "@/lib/i18n";
import { daysBetween } from "@/lib/resources";
import { formatHarptosDate } from "@/lib/harptos";

import { guildRequirement, numerals } from "@/lib/guild";

import { WorkerSection } from "./BuildingModal";
import type { BuildingWithNpcs } from "@/lib/types";
import { BUILDING_BLUEPRINTS, palisadeBonus, palisadeUpgrade, PALISADE_UPGRADES } from "@/lib/game-data";
import LocationModal from "./LocationModal";

const P = {
  inkFaded: "#6b5035",
  goldDark: "#8b6a30",
  border: "rgba(139,106,48,0.25)",
};

const LEVEL_DESCRIPTION: Record<number, string> = {
  0: "The palisade is in ruins — gaps and rotted timbers leave Leilon exposed. Travelers wander in unchallenged.",
  1: "Fresh timbers close the gaps in the palisade. Only the roads into Leilon remain open.",
  2: "Heavy wooden gates guard the roads into Leilon. At dusk, the watch bars them for the night.",
  3: "A second row of timber and a packed earth embankment reinforce the walls between the two gates.",
};

interface PalisadeModalProps {
  upgradeAction?:React.ReactNode;
  buildingMode?:boolean;
  builders: number;
  cityDate: string;
  due?: string | null;
  gates?: BuildingWithNpcs;
  locked: boolean;
  freeWorkers: number;
  guildTier: number;
  level: number;
  /** Required for desktop anchored positioning; omitted on mobile (fullscreen). */
  anchorRect?: DOMRect | null;
  onClose: () => void;
}

export default function PalisadeModal({ upgradeAction, buildingMode, builders = 0, due, cityDate, gates, locked, freeWorkers, guildTier, level, anchorRect, onClose }: PalisadeModalProps) {
  const tr = useTranslation();
  const next = palisadeUpgrade(level);
  const remaining = due ? daysBetween(cityDate, due) : 0;
  const cost = next?.cost;
  const requirement = cost && guildRequirement("palisade", level + 1, guildTier);
  return (
    <LocationModal title={tr("Palisade")} subtitle={level ? tr.format("Level {0} · {1}", numerals[level], tr(PALISADE_UPGRADES[level - 1].name)) : tr("Ruined")}
      description={tr(LEVEL_DESCRIPTION[level])} anchorRect={anchorRect} onClose={onClose}>
      <p style={{ marginBottom: "12px", color: P.inkFaded }}>
        {tr("Town safety +")}{palisadeBonus(level, gates?.workers)} {tr("points")}{buildingMode && !due && next && <>
          <br/>{tr(next.name)} · {tr.language==="pl"?"Maks. bezpieczeństwo":"Maximum safety"} +{PALISADE_UPGRADES[level-1]?.safety ?? 0} → <strong>+{next.safety}</strong>
        </>}
      </p>
      {level >= 1 && <p style={{ marginBottom: "10px", fontSize: "13px" }}>
        {tr("Each gate needs 2 guards. Fill all 4 posts for +5 safety. Guards earn Guard XP and a base wage of 1 gold per day.")}
      </p>}
      {!buildingMode && gates && <WorkerSection key={gates.workers} building={gates} stats={BUILDING_BLUEPRINTS.palisade[level === 2 ? "level_2" : "level_3"]}
        freeWorkers={freeWorkers} lockReason={locked ? "Assignments locked" : null} />}
      {due && <p style={{ marginTop: "10px" }}>
        <strong>{tr(next?.name)} {tr("under construction")}</strong><br />
        {remaining} {tr.noun(remaining, "day")} {tr("remaining · Due")} {formatHarptosDate(due)}
      </p>}
      {buildingMode && !due && cost && (
        <div className="mt-5">
          {requirement && <p className="build-warning" style={{ marginBottom: "6px" }}>{tr(requirement)}</p>}
          <div style={{
            display: "flex", alignItems: "center", gap: "6px",
            marginBottom: "6px",
          }}>
            <span style={{
              fontFamily: "var(--font-cinzel), serif",
              fontSize: "10px",
              fontWeight: 700,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: P.goldDark,
            }}>
              {tr("Upgrade Cost ·")} <DaysIcon size={16}/> {next.days} {tr("days")}
            </span>
          </div>
          <div style={{
            borderRadius: "3px",
            border: `1px solid ${P.border}`,
            background: "rgba(139,106,48,0.06)",
            padding: "10px 12px",
            display: "flex",
            alignItems: "center",
            gap: "14px",
            flexWrap: "wrap",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
              <GoldIcon/>
              <span style={{ fontSize: "13px", fontWeight: 700, color: "#8b6a20" }}>{cost.gold}</span>
              <span style={{ fontSize: "10px", color: P.inkFaded }}>{tr("gold")}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
              <MaterialsIcon/>
              <span style={{ fontSize: "13px", fontWeight: 700, color: "#3a6a7a" }}>{cost.materials}</span>
              <span style={{ fontSize: "10px", color: P.inkFaded }}>{tr("materials")}</span>
            </div>
          </div>
        </div>
      )}
      {(due || next) && upgradeAction}
    </LocationModal>
  );
}
