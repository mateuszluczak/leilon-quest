"use client";

import { useState } from "react";
import { Menu, ScrollText, Users, Swords, X } from "lucide-react";
import type { City } from "@/lib/schema";
import { formatHarptosDate } from "@/lib/harptos";

interface MobileTopBarProps {
  city: City;
  onGazetteOpen: () => void;
  onCitizensOpen: () => void;
  onQuestsOpen: () => void;
}

export default function MobileTopBar({ city, onGazetteOpen, onCitizensOpen, onQuestsOpen }: MobileTopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  function pick(handler: () => void) {
    return () => { setMenuOpen(false); handler(); };
  }

  return (
    <>
      <header
        className="shrink-0 flex items-center gap-3 px-3"
        style={{
          height: 44,
          background: "linear-gradient(180deg, #18120a 0%, #120d07 100%)",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
          boxShadow: "0 2px 12px rgba(0,0,0,0.7)",
        }}
      >
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          className="flex h-9 w-9 items-center justify-center rounded border border-stone-700/60 bg-stone-950/85 text-stone-300 active:bg-stone-800"
        >
          <Menu size={18} />
        </button>

        <div className="min-w-0 flex-1 text-center">
          <div
            className="truncate"
            style={{
              fontFamily: "var(--font-cinzel), serif",
              color: "#d4c090",
              fontSize: 13,
              letterSpacing: "0.08em",
              lineHeight: 1.1,
            }}
          >
            City of Leilon
          </div>
          <div
            className="truncate"
            style={{
              color: "rgba(200,168,75,0.55)",
              fontSize: 9,
              letterSpacing: "0.08em",
              fontStyle: "italic",
              marginTop: 1,
            }}
          >
            {formatHarptosDate(city.currentDate)}
          </div>
        </div>

        {/* Spacer to balance the hamburger button so the title stays centred */}
        <div aria-hidden="true" className="h-9 w-9 shrink-0" />
      </header>

      {menuOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            style={{ background: "rgba(0,0,0,0.55)" }}
            onClick={() => setMenuOpen(false)}
          />
          <nav
            className="fixed top-0 left-0 bottom-0 z-50 flex flex-col"
            style={{
              width: "min(78vw, 280px)",
              background: "linear-gradient(180deg, #1a130a 0%, #110b06 100%)",
              borderRight: "1px solid rgba(200,168,75,0.25)",
              boxShadow: "4px 0 20px rgba(0,0,0,0.6)",
            }}
          >
            <div
              className="flex items-center justify-between px-4"
              style={{
                height: 52,
                borderBottom: "1px solid rgba(200,168,75,0.18)",
              }}
            >
              <span
                style={{
                  fontFamily: "var(--font-cinzel), serif",
                  color: "#c8a84b",
                  fontSize: 12,
                  letterSpacing: "0.18em",
                  textTransform: "uppercase",
                }}
              >
                Menu
              </span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="flex h-8 w-8 items-center justify-center rounded text-stone-500 active:bg-stone-800"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex flex-col gap-1 px-2 py-3">
              <MenuItem icon={<ScrollText size={16} />} label="Gazette"  onClick={pick(onGazetteOpen)}  />
              <MenuItem icon={<Users size={16} />}      label="Citizens" onClick={pick(onCitizensOpen)} />
              <MenuItem icon={<Swords size={16} />}     label="Quests"   onClick={pick(onQuestsOpen)}   />
            </div>
          </nav>
        </>
      )}
    </>
  );
}

function MenuItem({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-3 rounded px-3 py-2.5 text-left text-stone-200 transition active:bg-stone-800/80"
    >
      <span style={{ color: "#c8a84b" }}>{icon}</span>
      <span style={{ fontSize: 14, letterSpacing: "0.04em" }}>{label}</span>
    </button>
  );
}
