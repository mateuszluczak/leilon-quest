"use client";

import { useEffect, useRef, useState } from "react";
import { Coins, Hammer } from "lucide-react";
import { PALISADE_UPGRADE_COST } from "@/lib/game-data";
import { useIsMobile } from "@/lib/useMediaQuery";

const MODAL_W = 320;
const MODAL_GAP = 12;

// Parchment palette — mirrors BuildingModal
const P = {
  bg:       "radial-gradient(ellipse at 30% 10%, #f8edc8 0%, #f0e0a8 50%, #e4d090 100%)",
  ink:      "#2a1f0e",
  inkFaded: "#6b5035",
  gold:     "#c8a84b",
  goldDark: "#8b6a30",
  border:   "rgba(139,106,48,0.5)",
  leather:  "linear-gradient(180deg, #1e130a 0%, #2d1c0e 100%)",
} as const;

const LEVEL_LABEL: Record<number, string> = {
  0: "Ruined",
  1: "Level I",
  2: "Level II",
};

const LEVEL_BADGE_COLOR: Record<number, string> = {
  0: "#8b3020",
  1: "#3a6a3a",
  2: "#c8a84b",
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
        role="dialog"
        aria-modal="true"
        style={{
          ...style,
          maxHeight: isMobile ? "100vh" : "72vh",
          height: isMobile ? "100vh" : undefined,
          display: "flex",
          flexDirection: "column",
          borderRadius: isMobile ? 0 : "3px",
          boxShadow: isMobile ? "none" : "0 8px 40px rgba(0,0,0,0.75), 0 2px 12px rgba(0,0,0,0.5)",
          border: isMobile ? "none" : `1px solid ${P.goldDark}`,
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div
          style={{
            background: P.leather,
            borderBottom: `1px solid ${P.goldDark}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "10px 14px",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
            <h2 style={{
              fontFamily: "var(--font-cinzel), serif",
              color: "#d4b460",
              fontSize: "15px",
              letterSpacing: "0.06em",
              margin: 0,
            }}>
              Palisade
            </h2>
            <span style={{
              fontFamily: "var(--font-cinzel), serif",
              color: LEVEL_BADGE_COLOR[level],
              fontSize: "10px",
              fontWeight: 700,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
            }}>
              {LEVEL_LABEL[level]}
            </span>
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); onClose(); }}
            aria-label="Close"
            style={{ color: "#6b5035", background: "none", border: "none", cursor: "pointer", padding: "2px", lineHeight: 1 }}
            onMouseEnter={(e) => (e.currentTarget.style.color = P.gold)}
            onMouseLeave={(e) => (e.currentTarget.style.color = "#6b5035")}
          >
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M6 6l8 8M14 6l-8 8" />
            </svg>
          </button>
        </div>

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
                  background: "rgba(200,168,75,0.08)",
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
