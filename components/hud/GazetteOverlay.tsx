"use client";

import { useCallback, useEffect, useState } from "react";
import { TrendingUp, Coins, Heart, Clock, Users, Scroll, Archive, User, PenLine, List, ChevronUp, ChevronDown } from "lucide-react";
import { useCityUpdate } from "@/lib/sseClient";
import CivicFilter from "./CivicFilter";
import CivicModal from "./CivicModal";
import type { TownRecord } from "@/lib/schema";
import { formatHarptosDate } from "@/lib/harptos";

/* ─── Type labels & colours ──────────────────────────────────── */
const TYPE_META: Record<string, { icon: React.ReactNode; label: string; color: string; bg: string }> = {
  upgrade:      { icon: <TrendingUp size={11} />, label: "Upgrade",  color: "#c8a84b", bg: "rgba(200,168,75,0.12)"  },
  resource:     { icon: <Coins      size={11} />, label: "Resource", color: "#7ab4c8", bg: "rgba(122,180,200,0.10)" },
  morale:       { icon: <Heart      size={11} />, label: "Morale",   color: "#6ab46a", bg: "rgba(106,180,106,0.10)" },
  time_advance: { icon: <Clock      size={11} />, label: "Time",     color: "#8a9a7a", bg: "rgba(138,154,122,0.10)" },
  population:   { icon: <Users      size={11} />, label: "Pop",      color: "#7ab47a", bg: "rgba(122,180,122,0.10)" },
  quest:        { icon: <Scroll     size={11} />, label: "Quest",    color: "#c87a4b", bg: "rgba(200,122,75,0.10)"  },
  stash:        { icon: <Archive    size={11} />, label: "Stash",    color: "#c8a84b", bg: "rgba(200,168,75,0.08)"  },
  npc:          { icon: <User       size={11} />, label: "NPC",      color: "#a08aaa", bg: "rgba(160,138,170,0.10)" },
  dm_note:      { icon: <PenLine    size={11} />, label: "DM Note",  color: "#6b5035", bg: "rgba(139,106,48,0.10)"  },
};

const ALL_FILTER = "all";

interface GazetteOverlayProps {
  onClose: () => void;
}

export default function GazetteOverlay({ onClose }: GazetteOverlayProps) {
  const [records, setRecords] = useState<TownRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(ALL_FILTER);
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set());

  function toggleDate(date: string) {
    setExpandedDates((prev) => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  }

  const COLLAPSE_THRESHOLD = 2;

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



  // Collect types that actually appear in records
  const presentTypes = Array.from(new Set(records.map((r) => r.type)));

  const visible = filter === ALL_FILTER
    ? records
    : records.filter((r) => r.type === filter);

  return (
    <CivicModal navigation title="The Leilon Gazette" subtitle="Chronicle of Events & Civic Records" register="Civic archives" onClose={onClose}>
        {/* ── Filter chips ── */}
        {!loading && presentTypes.length > 0 && (
          <div style={{
            display: "flex",
            flexWrap: "nowrap",
            gap: "6px",
            padding: "14px 28px",
            borderBottom: "1px solid rgba(139,106,48,0.2)",
            flexShrink: 0,
            overflowX: "auto",
          }}>
            <Chip
              icon={<List size={11} />}
              label="All"
              active={filter === ALL_FILTER}
              onClick={() => setFilter(ALL_FILTER)}
            />
            {presentTypes.map((t) => {
              const m = TYPE_META[t] ?? { icon: "·", label: t, color: "#6b5035", bg: "rgba(139,106,48,0.1)" };
              return (
                <Chip
                  key={t}
                  icon={m.icon}
                  label={m.label}
                  active={filter === t}
                  onClick={() => setFilter(t)}
                />
              );
            })}
          </div>
        )}

        {/* ── Records list ── */}
        <div style={{ flex: 1, overflowY: "auto", padding: "12px 32px 24px" }}>
          {loading && (
            <p style={{ textAlign: "center", color: "#6b5035", fontStyle: "italic", fontSize: "14px", marginTop: "40px" }}>
              Consulting the archives…
            </p>
          )}

          {!loading && visible.length === 0 && (
            <p style={{ textAlign: "center", color: "#6b5035", fontStyle: "italic", fontSize: "14px", marginTop: "40px" }}>
              No records to show.
            </p>
          )}

          {!loading && visible.length > 0 && (() => {
            // Group records by game date, preserving sort order
            const groups: { date: string; records: TownRecord[] }[] = [];
            for (const r of visible) {
              if (groups.length === 0 || groups[groups.length - 1].date !== r.gameDate) {
                groups.push({ date: r.gameDate, records: [r] });
              } else {
                groups[groups.length - 1].records.push(r);
              }
            }
            return (
              <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                {groups.map((group) => {
                  const isExpanded = expandedDates.has(group.date);
                  const hidden = group.records.length - COLLAPSE_THRESHOLD;
                  const shown = isExpanded ? group.records : group.records.slice(0, COLLAPSE_THRESHOLD);

                  return (
                    <div key={group.date}>
                      {/* Date heading */}
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
                        <div style={{ flex: 1, height: "1px", background: "rgba(139,106,48,0.35)" }} />
                        <span style={{
                          fontFamily: "var(--font-cinzel), serif",
                          fontSize: "11px",
                          fontWeight: 700,
                          letterSpacing: "0.14em",
                          textTransform: "uppercase",
                          color: "#6b5035",
                          whiteSpace: "nowrap",
                        }}>
                          {formatHarptosDate(group.date)}
                        </span>
                        <div style={{ flex: 1, height: "1px", background: "rgba(139,106,48,0.35)" }} />
                      </div>

                      {/* Records for this date */}
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        {shown.map((r) => {
                          const m = TYPE_META[r.type] ?? { icon: "·", label: r.type, color: "#6b5035", bg: "rgba(139,106,48,0.06)" };
                          return (
                            <div
                              key={r.id}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "14px",
                                padding: "8px 14px 10px",
                                borderRadius: "2px",
                                border: "1px solid rgba(139,106,48,0.25)",
                                background: "rgba(255,248,220,0.5)",
                              }}
                            >
                              {/* Type badge */}
                              <div style={{ flexShrink: 0 }}>
                                <span style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "4px",
                                  fontSize: "8px",
                                  fontWeight: 700,
                                  textTransform: "uppercase",
                                  letterSpacing: "0.10em",
                                  fontFamily: "var(--font-cinzel), serif",
                                  color: m.color,
                                  background: m.bg,
                                  padding: "3px 7px",
                                  borderRadius: "2px",
                                  whiteSpace: "nowrap",
                                  border: `1px solid ${m.color}40`,
                                }}>
                                  {m.icon}
                                  {m.label}
                                </span>
                              </div>

                              {/* Content */}
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <p style={{ fontSize: "13px", lineHeight: 1.55, color: "#2a1f0e", margin: 0 }}>
                                  {r.description}
                                </p>
                              </div>
                            </div>
                          );
                        })}

                        {/* Collapse toggle */}
                        {hidden > 0 && (
                          <button
                            onClick={() => toggleDate(group.date)}
                            style={{
                              background: "rgba(139,106,48,0.06)",
                              border: "1px solid rgba(139,106,48,0.25)",
                              borderRadius: "2px",
                              padding: "6px 14px",
                              fontSize: "11px",
                              fontFamily: "var(--font-cinzel), serif",
                              letterSpacing: "0.08em",
                              color: "#8b6a30",
                              cursor: "pointer",
                              width: "100%",
                              transition: "background 0.12s",
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(139,106,48,0.13)")}
                            onMouseLeave={(e) => (e.currentTarget.style.background = "rgba(139,106,48,0.06)")}
                          >
                            <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                              {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                              {isExpanded ? "Show less" : `Show ${hidden} more`}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>

    </CivicModal>
  );
}

function Chip({
  icon, label, active, onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return <CivicFilter active={active} onClick={onClick}>{icon}{label}</CivicFilter>;
}
