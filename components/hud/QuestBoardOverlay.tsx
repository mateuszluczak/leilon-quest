"use client";

import { useCallback, useEffect, useState } from "react";
import { useCityUpdate } from "@/lib/sseClient";
import { useIsMobile } from "@/lib/useMediaQuery";
import type { Quest } from "@/lib/schema";
import { formatHarptosDate } from "@/lib/harptos";

const INK       = "#2a1f0e";
const INK_MUTED = "#6b5035";
const GOLD      = "#8b6a20";
const BORDER    = "rgba(139,106,48,0.25)";

const QUEST_BADGE: Record<string, { bg: string; color: string; label: string }> = {
  active:    { bg: "rgba(139,48,32,0.10)",  color: "#8b3020", label: "Active"    },
  completed: { bg: "rgba(50,100,50,0.10)",  color: "#3a6a3a", label: "Completed" },
  failed:    { bg: "rgba(80,60,40,0.10)",   color: "#6b5035", label: "Failed"    },
  expired:   { bg: "rgba(80,60,40,0.10)",   color: "#6b5035", label: "Expired"   },
};

type Tab = "active" | "completed" | "expired";

/** Days remaining until a quest expires. Null if no expiry set. */
function daysUntilExpiry(quest: Quest, cityDate: string): number | null {
  if (quest.expiresAfterDays == null) return null;
  const posted = new Date(quest.dateAdded).getTime();
  const current = new Date(cityDate).getTime();
  const elapsed = Math.floor((current - posted) / 86400000);
  return quest.expiresAfterDays - elapsed;
}

interface QuestBoardOverlayProps {
  cityDate: string;
  onClose: () => void;
}

export default function QuestBoardOverlay({ cityDate, onClose }: QuestBoardOverlayProps) {
  const isMobile = useIsMobile();
  const [quests, setQuests] = useState<Quest[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("active");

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

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  // Partition quests: expired = active with past deadline; failed treated as expired
  const activeQuests    = quests.filter((q) => {
    if (q.status !== "active") return false;
    const rem = daysUntilExpiry(q, cityDate);
    return rem === null || rem > 0;
  });
  const completedQuests = quests.filter((q) => q.status === "completed");
  const expiredQuests   = quests.filter((q) => {
    if (q.status === "failed") return true;
    if (q.status !== "active") return false;
    const rem = daysUntilExpiry(q, cityDate);
    return rem !== null && rem <= 0;
  });

  const counts = { active: activeQuests.length, completed: completedQuests.length, expired: expiredQuests.length };

  const TABS: { key: Tab; label: string }[] = [
    { key: "active",    label: "Active"    },
    { key: "completed", label: "Completed" },
    { key: "expired",   label: "Expired"   },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(8,5,2,0.82)", backdropFilter: "blur(2px)" }}
      onClick={onClose}
    >
      <div
        className="relative flex flex-col"
        style={{
          width: isMobile ? "100vw" : "min(680px, 96vw)",
          height: isMobile ? "100vh" : undefined,
          maxHeight: isMobile ? "100vh" : "88vh",
          background: "radial-gradient(ellipse at 50% 0%, #faf2d4 0%, #f2e2a8 40%, #e8d490 100%)",
          border: isMobile ? "none" : "1px solid rgba(139,106,48,0.45)",
          boxShadow: isMobile ? "none" : "0 24px 80px rgba(0,0,0,0.8), 0 0 0 4px rgba(139,106,48,0.10), inset 0 1px 0 rgba(255,255,255,0.5)",
          borderRadius: isMobile ? 0 : "3px",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          style={{
            position: "absolute", top: "12px", right: "14px",
            background: "none", border: "none", cursor: "pointer",
            color: GOLD, lineHeight: 1, padding: "4px", fontSize: "18px",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = INK)}
          onMouseLeave={(e) => (e.currentTarget.style.color = GOLD)}
          aria-label="Close"
        >
          ✕
        </button>

        {/* Header */}
        <div style={{ padding: "24px 32px 0", textAlign: "center", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
            <div style={{ flex: 1, height: "2px", background: `linear-gradient(90deg, transparent, ${GOLD})` }} />
            <span style={{ color: GOLD, fontSize: "11px", letterSpacing: "0.2em" }}>✦ ✦ ✦</span>
            <div style={{ flex: 1, height: "2px", background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
          </div>

          <h1 style={{
            fontFamily: "var(--font-cinzel), serif",
            fontSize: "clamp(18px, 3.5vw, 26px)",
            color: INK,
            letterSpacing: "0.08em",
            lineHeight: 1.1,
            margin: 0,
          }}>
            Quest Board
          </h1>

          <p style={{
            fontFamily: "var(--font-cinzel), serif",
            fontSize: "11px",
            color: INK_MUTED,
            fontStyle: "italic",
            letterSpacing: "0.12em",
            margin: "5px 0 10px",
          }}>
            Missions &amp; Undertakings of Leilon
          </p>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ flex: 1, height: "1px", background: `${GOLD}60` }} />
            <div style={{ height: "5px", width: "5px", borderRadius: "50%", background: GOLD }} />
            <div style={{ flex: 1, height: "1px", background: `${GOLD}60` }} />
          </div>
        </div>

        {/* Tab bar */}
        {!loading && (
          <div style={{
            display: "flex",
            gap: "6px",
            padding: "10px 20px",
            borderBottom: `1px solid ${BORDER}`,
            flexShrink: 0,
          }}>
            {TABS.map(({ key, label }) => {
              const active = tab === key;
              const count = counts[key];
              return (
                <button
                  key={key}
                  onClick={() => setTab(key)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "3px 12px",
                    fontSize: "10px",
                    fontWeight: active ? 700 : 500,
                    fontFamily: "var(--font-cinzel), serif",
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    whiteSpace: "nowrap",
                    borderRadius: "2px",
                    border: `1px solid ${active ? GOLD : BORDER}`,
                    background: active ? `${GOLD}18` : "transparent",
                    color: active ? GOLD : INK_MUTED,
                    cursor: "pointer",
                    transition: "all 0.12s",
                  }}
                >
                  {label}
                  {count > 0 && (
                    <span style={{
                      fontSize: "9px",
                      fontWeight: 700,
                      background: active ? `${GOLD}30` : `${GOLD}14`,
                      color: active ? GOLD : INK_MUTED,
                      borderRadius: "10px",
                      padding: "0 5px",
                      lineHeight: "14px",
                    }}>
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Content */}
        <div style={{ flex: 1, overflowY: "auto", padding: "16px 32px 24px" }}>
          {loading && (
            <p style={{ textAlign: "center", color: INK_MUTED, fontStyle: "italic", fontSize: "14px", marginTop: "40px" }}>
              Consulting the quest board…
            </p>
          )}

          {!loading && tab === "active" && (
            activeQuests.length === 0
              ? <p style={{ textAlign: "center", color: INK_MUTED, fontStyle: "italic", fontSize: "13px", marginTop: "40px" }}>No active quests posted.</p>
              : <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  {activeQuests.map((q) => <QuestCard key={q.id} quest={q} cityDate={cityDate} />)}
                </div>
          )}

          {!loading && tab === "completed" && (
            completedQuests.length === 0
              ? <p style={{ textAlign: "center", color: INK_MUTED, fontStyle: "italic", fontSize: "13px", marginTop: "40px" }}>No completed quests yet.</p>
              : <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  {completedQuests.map((q) => <QuestCard key={q.id} quest={q} cityDate={cityDate} dimmed />)}
                </div>
          )}

          {!loading && tab === "expired" && (
            expiredQuests.length === 0
              ? <p style={{ textAlign: "center", color: INK_MUTED, fontStyle: "italic", fontSize: "13px", marginTop: "40px" }}>No expired or failed quests.</p>
              : <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  {expiredQuests.map((q) => <QuestCard key={q.id} quest={q} cityDate={cityDate} dimmed />)}
                </div>
          )}
        </div>
      </div>
    </div>
  );
}

function QuestCard({ quest: q, cityDate, dimmed }: { quest: Quest; cityDate: string; dimmed?: boolean }) {
  const remaining = q.status === "active" ? daysUntilExpiry(q, cityDate) : null;
  const expired = remaining !== null && remaining <= 0;
  const urgentExpiry = remaining !== null && remaining > 0 && remaining <= 3;

  // Display "expired" badge for active quests past deadline
  const badgeKey = expired ? "expired" : q.status;
  const badge = QUEST_BADGE[badgeKey] ?? QUEST_BADGE.active;

  return (
    <div
      style={{
        borderRadius: "3px",
        border: `1px solid ${expired ? "rgba(139,48,32,0.4)" : BORDER}`,
        background: expired ? "rgba(139,48,32,0.04)" : "rgba(255,248,220,0.5)",
        padding: "10px 12px",
        opacity: dimmed ? 0.65 : 1,
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: "8px" }}>
        <span style={{
          flexShrink: 0, borderRadius: "3px", padding: "2px 6px",
          fontSize: "9px", fontWeight: 700, textTransform: "uppercase",
          letterSpacing: "0.08em",
          background: badge.bg, color: badge.color,
          border: `1px solid ${badge.color}40`,
          marginTop: "2px",
        }}>
          {badge.label}
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: "13px", fontWeight: 600, color: INK, margin: 0, lineHeight: 1.3 }}>
            {q.title}
          </p>
          {q.description && (
            <p style={{ fontSize: "12px", color: INK_MUTED, margin: "3px 0 0", lineHeight: 1.5 }}>
              {q.description}
            </p>
          )}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "5px", alignItems: "center" }}>
            <span style={{ fontSize: "10px", color: `${INK_MUTED}90`, fontStyle: "italic" }}>
              Posted {formatHarptosDate(q.dateAdded)}
            </span>
            {remaining !== null && !expired && (
              <span style={{
                fontSize: "9px", fontWeight: 700, textTransform: "uppercase",
                letterSpacing: "0.08em", fontFamily: "var(--font-cinzel), serif",
                color: urgentExpiry ? "#8b3020" : "#7a6010",
                background: urgentExpiry ? "rgba(139,48,32,0.08)" : "rgba(139,106,32,0.08)",
                border: `1px solid ${urgentExpiry ? "rgba(139,48,32,0.25)" : "rgba(139,106,32,0.2)"}`,
                borderRadius: "3px", padding: "1px 5px",
              }}>
                ⏳ {remaining} day{remaining !== 1 ? "s" : ""} left
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
