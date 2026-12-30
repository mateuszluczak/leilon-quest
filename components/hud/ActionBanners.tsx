"use client";

import { useTranslation } from "@/lib/i18n";
import { Hammer, Users, Swords, ChartColumn, DraftingCompass } from "lucide-react";

interface ActionBannersProps {
  building:boolean; onBuild:()=>void;
  onCitizensOpen: () => void;
  onQuestsOpen: () => void;
  onTechOpen: () => void;
  onEconomyOpen: () => void;
}

export default function ActionBanners({ building, onBuild, onCitizensOpen, onQuestsOpen, onEconomyOpen, onTechOpen }: ActionBannersProps) {
  const tr = useTranslation();
  return (
    <div className="city-actions"
      style={{
        position: "absolute",
        top: 50,
        left: "50%",
        transform: "translateX(-50%)",
        display: "flex",
        gap: 6,
        zIndex: 20,
        pointerEvents: "none",
      }}
    >
      <Banner icon={<Hammer size={14}/>} label={tr.language==="pl"?"Buduj":"Build"} active={building} onClick={onBuild}/>
      <Banner icon={<Users size={14} />}      label={tr.nav("Citizens")} onClick={onCitizensOpen} />
      <Banner icon={<ChartColumn size={14} />} label={tr.nav("Economy")} onClick={onEconomyOpen} />
      <Banner icon={<DraftingCompass size={14} />} label={tr("Guild")} onClick={onTechOpen} />
      <Banner icon={<Swords size={14} />}     label={tr("Quests")}   onClick={onQuestsOpen}   />
    </div>
  );
}

function Banner({
  active,
  icon,
  label,
  onClick,
}: {
  active?:boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  const tr = useTranslation();
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", pointerEvents: "all" }}>
      {/* Hanging pin / attachment to the bar */}
      <div style={{
        width: 8,
        height: 6,
        background: "linear-gradient(180deg, #c8a84b 0%, #8b6a30 100%)",
        borderRadius: "0 0 3px 3px",
        boxShadow: "0 1px 4px rgba(0,0,0,0.6)",
      }} />

      {/* Banner body */}
      <button
        aria-pressed={active}
        onClick={onClick}
        style={{
          width: 60,
          height: 58,
          padding: 0,
          border: "none",
          background: "none",
          cursor: "pointer",
          filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.7)) drop-shadow(0 0 1px rgba(200,168,75,0.4))",
          transition: "filter 0.15s, transform 0.15s",
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.filter = "drop-shadow(0 3px 10px rgba(0,0,0,0.8)) drop-shadow(0 0 3px rgba(200,168,75,0.7))";
          e.currentTarget.style.transform = "translateY(1px)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.filter = "drop-shadow(0 2px 6px rgba(0,0,0,0.7)) drop-shadow(0 0 1px rgba(200,168,75,0.4))";
          e.currentTarget.style.transform = "translateY(0)";
        }}
        title={tr(label)}
      >
        <div style={{
          width: "100%",
          height: "100%",
          clipPath: "polygon(0 0, 100% 0, 100% 72%, 50% 100%, 0 72%)",
          background: "linear-gradient(180deg, #2a1c0c 0%, #1a1008 50%, #120c05 100%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 4,
          paddingBottom: 8,
        }}>
          {/* Top decorative line */}
          <div style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 2,
            background: "linear-gradient(90deg, transparent, rgba(200,168,75,0.6), transparent)",
          }} />

          <span style={{ color: "#c8a84b", opacity: 0.9, display: "flex" }}>{icon}</span>
          <span style={{
            color: "#ead4a6",
            fontSize: "9px",
            fontFamily: "var(--font-cinzel), serif",
            letterSpacing: "0.04em",
            fontWeight: 600,
            lineHeight: 1,
          }}>
            {tr(label)}
          </span>
        </div>
      </button>
    </div>
  );
}
