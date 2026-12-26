"use client";

import { useTranslation } from "@/lib/i18n";
import { useEffect, useRef, useState, type ReactNode } from "react";
import CivicHeader from "@/components/hud/CivicHeader";
import { useIsMobile } from "@/lib/useMediaQuery";

const MODAL_W = 320;
const MODAL_GAP = 12;

// Parchment palette — mirrors BuildingModal
const P = {
  bg:       "var(--civic-parchment)",
  ink:      "#2a1f0e",
  inkFaded: "#6b5035",
  goldDark: "#8b6a30",
} as const;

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

interface LocationModalProps {
  title: string;
  subtitle?: string;
  description: string;
  anchorRect?: DOMRect | null;
  onClose: () => void;
  children?: ReactNode;
}

export default function LocationModal({ title, subtitle, description, anchorRect, onClose, children }: LocationModalProps) {
  const tr = useTranslation();
  const isMobile = useIsMobile();
  const panelRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (isMobile) return;
    function reposition() {
      if (!panelRef.current) return;
      const anchor = anchorRect ?? new DOMRect(window.innerWidth / 2, window.innerHeight / 2);
      setPos(calcPosition(anchor, panelRef.current.offsetHeight));
    }
    reposition();
    window.addEventListener("resize", reposition);
    return () => window.removeEventListener("resize", reposition);
  }, [anchorRect, title, subtitle, isMobile]);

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
        aria-label={tr(title)}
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
        <CivicHeader compact title={tr(title)} subtitle={tr(subtitle)} onClose={onClose} />

        {/* Body */}
        <div style={{ flex: 1, overflowY: "auto", padding: "14px", background: P.bg, color: P.ink }}>
          <p style={{ fontSize: "13px", lineHeight: 1.6, fontStyle: "italic", color: P.inkFaded, margin: children ? "0 0 12px" : 0 }}>
            {tr(description)}
          </p>

          {children}
        </div>
      </div>
    </>
  );
}
