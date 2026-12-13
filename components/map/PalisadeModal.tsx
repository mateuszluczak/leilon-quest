"use client";

import { useEffect, useRef, useState } from "react";
import { Coins, Hammer } from "lucide-react";
import { PALISADE_UPGRADE_COST } from "@/lib/game-data";
import CivicHeader from "@/components/hud/CivicHeader";
import { useIsMobile } from "@/lib/useMediaQuery";

const MODAL_W = 320;
const MODAL_GAP = 12;

// Parchment palette — mirrors BuildingModal
const P = {
  bg:       "var(--civic-parchment)",
  ink:      "#2a1f0e",
  inkFaded: "#6b5035",
  gold:     "#c8a84b",
  goldDark: "#8b6a30",
  border:   "rgba(139,106,48,0.25)",
} as const;

const LEVEL_LABEL: Record<number, string> = {
  0: "Ruined",
  1: "Level I",
  2: "Level II",
};



const LEVEL_DESCRIPTION: Record<number, string> = {
  0: "The palisade is in ruins — gaps and rotted timbers leave Leilon exposed. Travelers wander in unchallenged.",
  1: "A sturdy wooden palisade rings the city. Watchposts guard the gates and a moderate threat is held at bay.",
  2: "Reinforced timber and stone bastions form a formidable defensive line. Few enemies risk an assault on Leilon.",
};

function calcPosition(anchor: DOMRect, modalH: number): { top: number; left: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pad = 8;
  const effectiveH = Math.min(modalH, vh * 0.72);

  const spaceRight = vw - anchor.right - MODAL_GAP - pad;
  const spaceLeft  = anchor.left - MODAL_GAP - pad;
  const useRight   = spaceRight >= MODAL_W || spaceRight >= spaceLeft;

  const left = useRight
    ? Math.min(anchor.right + MODAL_GAP, vw - MODAL_W - pad)
    : Math.max(pad, anchor.left - MODAL_GAP - MODAL_W);

  const top = Math.max(pad, Math.min(vh - effectiveH - pad, anchor.top));
  return { top, left };
}

interface PalisadeModalProps {
  level: number;
  /** Required for desktop anchored positioning; omitted on mobile (fullscreen). */
  anchorRect?: DOMRect | null;
  onClose: () => void;
}

export default function PalisadeModal({ level, anchorRect, onClose }: PalisadeModalProps) {
  const isMobile = useIsMobile();
  const panelRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (isMobile || !anchorRect) return;
    if (panelRef.current) {
      setPos(calcPosition(anchorRect, panelRef.current.offsetHeight));
    }
  }, [anchorRect, level, isMobile]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  const style: React.CSSProperties = isMobile
    ? { position: "fixed", inset: 0, width: "100vw", zIndex: 50 }
    : pos
    ? { position: "fixed", top: pos.top, left: pos.left, width: MODAL_W, zIndex: 50 }
    : { position: "fixed", top: -9999, left: -9999, width: MODAL_W, zIndex: 50, visibility: "hidden" };

  return (
    <>
      {!isMobile && <div className="fixed inset-0 z-40" onClick={onClose} />}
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
        <CivicHeader compact title="Palisade" register="City defences" subtitle={LEVEL_LABEL[level]} onClose={onClose} />

        {/* Body */}
        <div style={{ flex: 1, overflowY: "auto", padding: "14px", background: P.bg, color: P.ink }}>
          <p style={{ fontSize: "13px", lineHeight: 1.6, fontStyle: "italic", color: P.inkFaded, margin: "0 0 12px" }}>
            {LEVEL_DESCRIPTION[level]}
          </p>

          {(() => {
            const cost = PALISADE_UPGRADE_COST[level];
            if (!cost) return null;
            return (
              <div>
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
            );
          })()}
        </div>
      </div>
    </>
  );
}
