"use client";

import { guildRequirement, numerals } from "@/lib/guild";
import { Coins, Hammer } from "lucide-react";
import { palisadeBonus, PALISADE_UPGRADES } from "@/lib/game-data";
import LocationModal from "./LocationModal";

const P = {
  inkFaded: "#6b5035",
  goldDark: "#8b6a30",
  border: "rgba(139,106,48,0.25)",
};

const LEVEL_DESCRIPTION: Record<number, string> = {
  0: "The palisade is in ruins — gaps and rotted timbers leave Leilon exposed. Travelers wander in unchallenged.",
  1: "Watchposts overlook the wooden walls. Gaps remain where the old timbers gave way.",
  2: "Fresh timbers close the gaps in the palisade. Only the roads into Leilon remain open.",
  3: "Heavy wooden gates guard the roads into Leilon. At dusk, the watch bars them for the night.",
};

interface PalisadeModalProps {
  guildTier: number;
  level: number;
  /** Required for desktop anchored positioning; omitted on mobile (fullscreen). */
  anchorRect?: DOMRect | null;
  onClose: () => void;
}

export default function PalisadeModal({ guildTier, level, anchorRect, onClose }: PalisadeModalProps) {
  const next = PALISADE_UPGRADES[level];
  const cost = next?.cost;
  const requirement = cost && guildRequirement("palisade", level + 1, guildTier);
  return (
    <LocationModal title="Palisade" register="City defences" subtitle={level ? `Level ${numerals[level]} · ${PALISADE_UPGRADES[level - 1].name}` : "Ruined"}
      description={LEVEL_DESCRIPTION[level]} anchorRect={anchorRect} onClose={onClose}>
      <p style={{ marginBottom: "12px", color: P.inkFaded }}>
        Town safety +{palisadeBonus(level)} points{next && ` · ${next.name} +${next.safety} points total`}
      </p>
      {cost && (
        <div>
          {requirement && <p style={{ marginBottom: "6px" }}>{requirement}</p>}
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
              Upgrade Cost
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
              <Coins size={13} color="#8b6a20" />
              <span style={{ fontSize: "13px", fontWeight: 700, color: "#8b6a20" }}>{cost.gold}</span>
              <span style={{ fontSize: "10px", color: P.inkFaded }}>gold</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
              <Hammer size={13} color="#3a6a7a" />
              <span style={{ fontSize: "13px", fontWeight: 700, color: "#3a6a7a" }}>{cost.materials}</span>
              <span style={{ fontSize: "10px", color: P.inkFaded }}>materials</span>
            </div>
          </div>
        </div>
      )}
    </LocationModal>
  );
}
