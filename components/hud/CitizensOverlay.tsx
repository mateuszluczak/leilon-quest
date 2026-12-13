"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useCityUpdate, usePortraitUrl } from "@/lib/sseClient";
import { useIsMobile } from "@/lib/useMediaQuery";
import type { CitizenAssignmentOptions, CitizenWithDetails } from "@/lib/types";
import { canWork, citizenTypeLabel } from "@/lib/names";
import CitizenProfile from "./CitizenProfile";
import CitizenStatusBadge from "./CitizenStatusBadge";
import { tradeForBuilding, tradeLevel } from "@/lib/trades";
import { ContactRound, ArrowRightLeft, Check, MapPin, MoreHorizontal, Unlink, X } from "lucide-react";

/* ─── Types ──────────────────────────────────────────────────────── */

interface CitizenStats {
  total: number;
  healthy: number;
  injured: number;
  deceased: number;
  away: number;
  working: number;
  free: number;
  homemakers: number;
  elders: number;
  children: number;
  notables: number;
}

interface CitizensOverlayProps {
  onClose: () => void;
}

/* ─── Filter definitions ─────────────────────────────────────────── */

type FilterKey = "all" | "notable" | "working" | "idle" | "children" | "injured" | "away" | "deceased";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all",      label: "All"      },
  { key: "notable",  label: "Notable"  },
  { key: "working",  label: "Working"  },
  { key: "idle",     label: "Idle"     },
  { key: "children", label: "Children" },
  { key: "injured",  label: "Injured"  },
  { key: "away",     label: "Away"     },
  { key: "deceased", label: "Deceased" },
];

function applyFilter(citizens: CitizenWithDetails[], filter: FilterKey): CitizenWithDetails[] {
  switch (filter) {
    case "notable":  return citizens.filter((c) => c.role === "notable" && c.status !== "dead");
    case "working":  return citizens.filter((c) => !!c.buildingId && canWork(c));
    case "idle":     return citizens.filter((c) => !c.buildingId && canWork(c));
    case "children": return citizens.filter((c) => c.age < 14 && c.status !== "dead");
    case "injured":  return citizens.filter((c) => c.status === "injured");
    case "away":     return citizens.filter((c) => c.away === 1 && c.status !== "dead");
    case "deceased": return citizens.filter((c) => c.status === "dead");
    default:         return citizens.filter((c) => c.status !== "dead");
  }
}

/* ─── Sort ───────────────────────────────────────────────────────── */

type SortKey = "name" | "role" | "status" | "location";
type SortDir = "asc" | "desc";

function getAssignment(citizen: CitizenWithDetails): string {
  if (citizen.status === "dead") return citizen.buildingName ? `Buried at ${citizen.buildingName}` : "Buried";
  if (citizen.buildingName) return `At ${citizen.buildingName}`;
  if (citizen.role === "homemaker") return "Home";
  if (citizen.age < 14) return "At play";
  if (citizenTypeLabel(citizen) === "Elder") return "Retired";
  return "Unassigned";
}

function sortCitizens(citizens: CitizenWithDetails[], key: SortKey, dir: SortDir): CitizenWithDetails[] {
  return [...citizens].sort((a, b) => {
    let cmp = 0;
    switch (key) {
      case "name":
        if (a.role === "notable" && b.role !== "notable") return -1;
        if (b.role === "notable" && a.role !== "notable") return  1;
        cmp = `${a.lastName}${a.firstName}`.localeCompare(`${b.lastName}${b.firstName}`);
        break;
      case "role": {
        const la = a.role === "notable" && a.npcRole ? a.npcRole : citizenTypeLabel(a);
        const lb = b.role === "notable" && b.npcRole ? b.npcRole : citizenTypeLabel(b);
        cmp = la.localeCompare(lb);
        break;
      }
      case "status": {
        const order: Record<string, number> = { healthy: 0, injured: 1, dead: 2 };
        cmp = (order[a.status] ?? 0) - (order[b.status] ?? 0);
        break;
      }
      case "location":
        cmp = getAssignment(a).localeCompare(getAssignment(b));
        break;
    }
    return dir === "asc" ? cmp : -cmp;
  });
}

/* ─── Palette & shared style constants ───────────────────────────── */

const INK        = "#2a1f0e";
const INK_MUTED  = "#6b5035";
const GOLD       = "#8b6a20";
const BORDER     = "rgba(139,106,48,0.25)";
const PARCHMENT  = "radial-gradient(ellipse at 50% 0%, #faf2d4 0%, #f2e2a8 40%, #e8d490 100%)";

const COLS = "minmax(0, 1fr) minmax(0, 150px) 80px minmax(0, 160px) 28px";

/* ─── Sub-components ─────────────────────────────────────────────── */

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: "4px 12px",
        fontSize: "10px",
        fontWeight: active ? 700 : 500,
        fontFamily: "var(--font-cinzel), serif",
        letterSpacing: "0.09em",
        textTransform: "uppercase",
        borderRadius: "20px",
        border: `1px solid ${active ? GOLD : "rgba(139,106,32,0.35)"}`,
        background: active ? "rgba(139,106,32,0.14)" : "transparent",
        color: active ? GOLD : "rgba(139,106,32,0.75)",
        cursor: "pointer",
        transition: "all 0.12s ease",
        whiteSpace: "nowrap",
      }}
      onMouseEnter={(e) => {
        if (!active) {
          e.currentTarget.style.background = "rgba(139,106,32,0.07)";
          e.currentTarget.style.color = GOLD;
        }
      }}
      onMouseLeave={(e) => {
        if (!active) {
          e.currentTarget.style.background = "transparent";
          e.currentTarget.style.color = "rgba(139,106,32,0.75)";
        }
      }}
    >
      {label}
    </button>
  );
}

function StatPill({
  label, value, color, active, onClick,
}: {
  label: string;
  value: number;
  color?: string;
  active?: boolean;
  onClick?: () => void;
}) {
  const isClickable = !!onClick;
  return (
    <div
      onClick={onClick}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "5px",
        padding: "3px 10px",
        borderRadius: "20px",
        background: active ? "rgba(139,106,32,0.18)" : "rgba(139,106,32,0.08)",
        border: `1px solid ${active ? GOLD : BORDER}`,
        fontSize: "11px",
        color: INK_MUTED,
        flexShrink: 0,
        cursor: isClickable ? "pointer" : "default",
        transition: "background 0.12s, border-color 0.12s",
      }}
      onMouseEnter={(e) => {
        if (isClickable && !active) {
          e.currentTarget.style.background = "rgba(139,106,32,0.13)";
          e.currentTarget.style.borderColor = `${GOLD}80`;
        }
      }}
      onMouseLeave={(e) => {
        if (isClickable && !active) {
          e.currentTarget.style.background = "rgba(139,106,32,0.08)";
          e.currentTarget.style.borderColor = BORDER;
        }
      }}
    >
      <span style={{ fontFamily: "var(--font-cinzel), serif", letterSpacing: "0.05em", fontSize: "9px", textTransform: "uppercase" }}>
        {label}
      </span>
      <span style={{ fontWeight: 700, color: color ?? INK, fontSize: "12px" }}>
        {value}
      </span>
    </div>
  );
}

function TypeBadge({ label }: { label: string }) {
  const isNotable = label !== "Citizen" && label !== "Homemaker" && label !== "Elder" && label !== "Child";
  const color = isNotable ? GOLD : "rgba(120,90,40,0.65)";
  const bg    = isNotable ? "rgba(139,106,32,0.12)" : "rgba(139,106,32,0.06)";

  return (
    <span style={{
      maxWidth: "100%",
      overflowWrap: "anywhere",
      fontSize: "9px",
      fontWeight: 700,
      fontFamily: "var(--font-cinzel), serif",
      textTransform: "uppercase",
      letterSpacing: "0.1em",
      color,
      background: bg,
      border: `1px solid ${isNotable ? "rgba(139,106,32,0.35)" : BORDER}`,
      padding: "2px 7px",
      borderRadius: "2px",
      whiteSpace: "normal",
    }}>
      {label}
    </span>
  );
}


function CitizenPortrait({ citizen, size = 44, concealed = false }: { citizen: CitizenWithDetails; size?: number; concealed?: boolean }) {
  const [err, setErr] = useState(false);
  const portraitUrl = usePortraitUrl(citizen.portrait);
  const initials = concealed ? "??" : `${citizen.firstName[0]}${citizen.lastName[0]}`.toUpperCase();
  const fontSize = size <= 32 ? "10px" : "12px";

  if (concealed || !citizen.portrait || err) {
    return (
      <div style={{
        width: `${size}px`, height: `${size}px`, flexShrink: 0, borderRadius: "50%",
        border: `1px solid ${GOLD}70`, background: "rgba(139,106,32,0.12)",
        color: GOLD, fontFamily: "var(--font-cinzel), serif",
        fontSize, fontWeight: 700,
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        {initials}
      </div>
    );
  }
  return (
    <img
      src={portraitUrl!}
      alt={`${citizen.firstName} ${citizen.lastName}`}
      onError={() => setErr(true)}
      style={{
        width: `${size}px`, height: `${size}px`, flexShrink: 0, borderRadius: "50%",
        border: `1px solid ${GOLD}90`, objectFit: "cover",
      }}
    />
  );
}

function SortHeader({
  label, sortKey, currentKey, currentDir, onClick, align = "left",
}: {
  label: string;
  sortKey: SortKey;
  currentKey: SortKey;
  currentDir: SortDir;
  onClick: () => void;
  align?: "left" | "right";
}) {
  const isActive = sortKey === currentKey;
  return (
    <button
      onClick={onClick}
      style={{
        background: "none",
        border: "none",
        cursor: "pointer",
        padding: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: align === "right" ? "flex-end" : "flex-start",
        gap: "3px",
        fontSize: "8px",
        fontFamily: "var(--font-cinzel), serif",
        letterSpacing: "0.12em",
        textTransform: "uppercase",
        color: isActive ? GOLD : INK_MUTED,
        fontWeight: isActive ? 700 : 400,
      }}
    >
      {label}
      <span style={{ opacity: isActive ? 0.9 : 0.3, fontSize: "7px" }}>
        {isActive && currentDir === "desc" ? "▼" : "▲"}
      </span>
    </button>
  );
}

function CitizenActions({ citizen, disabledReason, saving, onChangeLocation, onUnassign, onViewProfile }: {
  citizen: CitizenWithDetails;
  disabledReason: string | null;
  saving: boolean;
  onChangeLocation: () => void;
  onUnassign: () => void;
  onViewProfile: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const name = citizen.concealed ? "concealed citizen" : `${citizen.firstName} ${citizen.lastName}`;

  useEffect(() => {
    if (!open) return;
    const dismiss = () => menuRef.current?.hidePopover();
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [open]);

  function showMenu() {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger || !menu) return;
    if (open) { menu.hidePopover(); return; }
    const rect = trigger.getBoundingClientRect();
    setPosition({
      left: Math.max(12, Math.min(rect.right - 248, window.innerWidth - 260)),
      top: rect.bottom + 170 > window.innerHeight ? Math.max(12, rect.top - 170) : rect.bottom + 5,
    });
    menu.showPopover();
    (menu.querySelector<HTMLButtonElement>("button:not(:disabled)") ?? menu).focus();
  }

  function run(action: () => void) {
    menuRef.current?.hidePopover();
    triggerRef.current?.focus();
    action();
  }

  return (
    <div style={{ display: "flex", justifyContent: "flex-end" }}>
      <button
        ref={triggerRef}
        type="button"
        className="citizen-actions-trigger"
        aria-label={`Actions for ${name}`}
        aria-haspopup="menu"
        aria-controls={`citizen-actions-${citizen.id}`}
        aria-expanded={open}
        onClick={showMenu}
      >
        <MoreHorizontal size={18} />
      </button>
      <div
        ref={menuRef}
        id={`citizen-actions-${citizen.id}`}
        popover="auto"
        role="menu"
        aria-label={`Actions for ${name}`}
        tabIndex={-1}
        className="citizen-actions-menu"
        style={position}
        onToggle={(event) => setOpen(event.newState === "open")}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            menuRef.current?.hidePopover();
            triggerRef.current?.focus();
          } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
            event.preventDefault();
            const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
            const current = items.indexOf(document.activeElement as HTMLButtonElement);
            const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 :
              (current + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
            items[next]?.focus();
          }
        }}
      >
        <div className="citizen-actions-title">{citizen.concealed ? "???" : `${citizen.firstName} ${citizen.lastName}`}</div>
        <button type="button" role="menuitem" onClick={() => run(onViewProfile)}><ContactRound size={14} /> View profile</button>
        <button type="button" role="menuitem" disabled={saving || !!disabledReason} onClick={() => run(onChangeLocation)}>
          <ArrowRightLeft size={14} /> {citizen.buildingId ? "Change workplace" : "Assign workplace"}
        </button>
        {canWork(citizen) && citizen.buildingId && (
          <button type="button" role="menuitem" disabled={saving || !!disabledReason} onClick={() => run(onUnassign)}>
            <Unlink size={14} /> Unassign from workplace
          </button>
        )}
        {disabledReason && <p className="citizen-actions-reason">{disabledReason}</p>}
        {saving && <p className="citizen-actions-reason" role="status">Saving…</p>}
      </div>
    </div>
  );
}

function CitizenRow({ citizen, index, compact = false, actionDisabledReason, saving, onChangeLocation, onUnassign, onViewProfile }: {
  citizen: CitizenWithDetails;
  index: number;
  compact?: boolean;
  actionDisabledReason: string | null;
  saving: boolean;
  onChangeLocation: () => void;
  onUnassign: () => void;
  onViewProfile: () => void;
}) {
  const isConcealed = citizen.concealed === 1;
  const isAway      = citizen.away === 1;
  const isNotable   = citizen.role === "notable";
  const isInjured   = citizen.status === "injured";
  const isDeceased  = citizen.status === "dead";

  const typeLabel = isNotable && citizen.npcRole
    ? citizen.npcRole
    : citizenTypeLabel(citizen);

  const nameColor = isDeceased
    ? "rgba(80,70,60,0.5)"
    : isConcealed
    ? INK_MUTED
    : isNotable
    ? GOLD
    : isInjured
    ? "#8b3020"
    : INK;

  const rowBg = isDeceased
    ? "rgba(80,70,60,0.04)"
    : isAway
    ? "rgba(74,106,154,0.06)"
    : isNotable
    ? "rgba(139,106,32,0.10)"
    : index % 2 === 1
    ? "rgba(139,106,32,0.05)"
    : "transparent";

  const assignment = getAssignment(citizen);
  const portraitSize = 36;
  const actions = <CitizenActions citizen={citizen} disabledReason={actionDisabledReason} saving={saving} onChangeLocation={onChangeLocation} onUnassign={onUnassign} onViewProfile={onViewProfile} />;

  if (compact) {
    // Mobile layout: portrait + stacked text. Name on top (truncates),
    // then race/age, then a row of chips (type · status · location).
    return (
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: "10px",
          padding: "8px 12px",
          background: rowBg,
          borderBottom: `1px solid ${BORDER}`,
        }}
      >
        <CitizenPortrait citizen={citizen} size={portraitSize} concealed={isConcealed} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <button type="button" className="citizen-name-button" onClick={onViewProfile} style={{
            display: "block", width: "100%", textAlign: "left",
            fontWeight: 700,
            fontSize: 14,
            color: nameColor,
            lineHeight: 1.25,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}>
            {isConcealed ? "???" : `${citizen.firstName} ${citizen.lastName}`}
            {isNotable && !isConcealed && (
              <span style={{ marginLeft: 6, fontSize: 9, color: GOLD, verticalAlign: "middle", opacity: 0.8 }}>✦</span>
            )}
          </button>
          <div style={{ fontSize: 11, color: INK_MUTED, marginTop: 1, lineHeight: 1.1 }}>
            {isConcealed ? "??? · ?? yrs" : `${citizen.race} · ${citizen.age} yrs`}
            {!isConcealed && citizen.spouseName && (
              <span style={{ marginLeft: 8, opacity: 0.7 }}>♥ {citizen.spouseName}</span>
            )}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 5, alignItems: "center" }}>
            <TypeBadge label={typeLabel} />
            <CitizenStatusBadge status={citizen.status} away={citizen.away} />
            <span className="citizen-location-label">{assignment}</span>
          </div>
        </div>
        {actions}
      </div>
    );
  }

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: COLS,
        alignItems: "center",
        gap: "12px",
        padding: "7px 16px",
        background: rowBg,
        borderBottom: `1px solid ${BORDER}`,
        transition: "background 0.1s",
      }}
    >
      {/* Col 1: portrait + Name + race · age */}
      <div style={{ minWidth: 0, display: "flex", alignItems: "center", gap: "10px" }}>
        <CitizenPortrait citizen={citizen} size={portraitSize} concealed={isConcealed} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <button type="button" className="citizen-name-button" onClick={onViewProfile} style={{
            display: "block", width: "100%", textAlign: "left",
            fontWeight: 700,
            fontSize: "14px",
            color: nameColor,
            lineHeight: 1.25,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}>
            {isConcealed ? "???" : `${citizen.firstName} ${citizen.lastName}`}
            {isNotable && !isConcealed && (
              <span style={{ marginLeft: "6px", fontSize: "9px", color: GOLD, verticalAlign: "middle", opacity: 0.8 }}>
                ✦
              </span>
            )}
          </button>
          <div style={{ fontSize: "11px", color: INK_MUTED, marginTop: "1px", lineHeight: 1 }}>
            {isConcealed ? "??? · ?? yrs" : `${citizen.race} · ${citizen.age} yrs`}
            {!isConcealed && citizen.spouseName && (
              <span style={{ marginLeft: "8px", opacity: 0.7 }}>
                ♥ {citizen.spouseName}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Col 2: type badge */}
      <div style={{ minWidth: 0, display: "flex", alignItems: "center" }}>
        <TypeBadge label={typeLabel} />
      </div>

      {/* Col 3: status badge */}
      <div style={{ display: "flex", alignItems: "center" }}>
        <CitizenStatusBadge status={citizen.status} away={citizen.away} />
      </div>

      {/* Col 4: location */}
      <div style={{ minWidth: 0, display: "flex", alignItems: "center", justifyContent: "flex-end" }}>
        <span className="citizen-location-label">{assignment}</span>
      </div>
      {actions}
    </div>
  );
}

function WorkLocationPicker({ citizen, assignment, lockReason, saving, error, onClose, onAssign, professionsEnabled }: {
  citizen: CitizenWithDetails;
  assignment: CitizenAssignmentOptions;
  lockReason: string | null;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onAssign: (buildingId: string | null) => void;
  professionsEnabled: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const options = [
    ...assignment.locations.map((location) => ({
      id: location.id as string | null,
      name: location.name,
      detail: location.unavailableReason ?? `${location.workers} of ${location.capacity} positions filled${(() => { const trade = tradeForBuilding(location.id); return trade ? ` · ${tradeLevel(citizen[trade.field]).name} ${Math.round(tradeLevel(citizen[trade.field]).efficiency * 100)}%${professionsEnabled ? "" : " when enabled"}` : ""; })()}`,
      available: location.capacity - location.workers,
      blocked: !!location.unavailableReason || location.workers >= location.capacity,
    })),
    { id: null, name: "Unassigned", detail: "Release from the current workplace", available: 0, blocked: false },
  ];

  return (
    <dialog
      ref={dialogRef}
      className="citizen-location-dialog"
      aria-labelledby="citizen-location-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) {
          const rect = event.currentTarget.getBoundingClientRect();
          if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
        }
      }}
    >
      <header style={{ padding: "22px 24px 18px", borderBottom: `1px solid ${BORDER}` }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h2 id="citizen-location-title" style={{ fontFamily: "var(--font-cinzel), serif", fontSize: 15, color: INK, margin: 0 }}>Choose a workplace</h2>
          <button type="button" className="citizen-location-close" aria-label="Close location picker" onClick={onClose}><X size={18} /></button>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <CitizenPortrait citizen={citizen} size={40} />
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, color: INK }}>{citizen.firstName} {citizen.lastName}</div>
            <div style={{ fontSize: 12, color: INK_MUTED }}>Currently: {citizen.buildingName ?? "Unassigned"}</div>
          </div>
        </div>
      </header>
      <div style={{ padding: "10px 12px", display: "grid", gap: 4 }}>
        {options.map((option) => {
          const current = citizen.buildingId === option.id;
          const disabled = saving || !!lockReason || option.blocked || current;
          return (
            <button
              key={option.id ?? "unassigned"}
              type="button"
              className="citizen-location-option"
              data-current={current || undefined}
              disabled={disabled}
              onClick={() => onAssign(option.id)}
            >
              <span className="citizen-location-icon">{option.id ? <MapPin size={17} /> : <Unlink size={17} />}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 15, fontWeight: 700 }}>{option.name}</span>
                <span style={{ display: "block", fontSize: 11, color: INK_MUTED, marginTop: 2 }}>{option.detail}</span>
              </span>
              <span style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 5, flexShrink: 0 }}>
                {current ? <><Check size={14} /> Current</> : option.blocked ? (option.available <= 0 ? "Full" : "Unavailable") : option.id ? `${option.available} free` : "Release"}
              </span>
            </button>
          );
        })}
      </div>
      <footer aria-live="polite" style={{ borderTop: `1px solid ${BORDER}`, padding: "12px 24px", color: error ? "#8b3020" : INK_MUTED, fontSize: 11 }}>
        {error ? <span role="alert">{error}</span> : lockReason ?? (saving ? "Moving citizen…" : "Select a workplace to move this citizen immediately.")}
      </footer>
    </dialog>
  );
}

/* ─── Main overlay ───────────────────────────────────────────────── */

export default function CitizensOverlay({ onClose }: CitizensOverlayProps) {
  const isMobile = useIsMobile();
  const [citizens, setCitizens] = useState<CitizenWithDetails[]>([]);
  const [stats, setStats] = useState<CitizenStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [assignment, setAssignment] = useState<CitizenAssignmentOptions | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [profileId, setProfileId] = useState<number | null>(null);
  const [professionsEnabled, setProfessionsEnabled] = useState(false);
  const [isDm, setIsDm] = useState(false);

  /* Fetch */
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/citizens");
      if (!r.ok) throw new Error("Could not load citizens. Please try again.");
      const d = (await r.json()) as { citizens: CitizenWithDetails[]; stats: CitizenStats; assignment: CitizenAssignmentOptions; professionsEnabled: boolean; isDm: boolean };
      setCitizens(d.citizens);
      setStats(d.stats);
      setAssignment(d.assignment);
      setProfessionsEnabled(d.professionsEnabled);
      setIsDm(d.isDm);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load citizens.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useCityUpdate(load);

  async function assignCitizen(citizen: CitizenWithDetails, buildingId: string) {
    if (!canWork(citizen)) return;
    setSavingId(citizen.id);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/citizens", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ citizenId: citizen.id, buildingId: buildingId || null }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not change location.");
      const location = assignment?.locations.find((b) => b.id === buildingId)?.name;
      setNotice(`${citizen.firstName} ${citizen.lastName}: ${location ?? "Unassigned"}.`);
      setEditingId(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not change location. Please try again.");
    } finally {
      await load();
      setSavingId(null);
    }
  }

  function assignmentLock(citizen: CitizenWithDetails) {
    if (assignment?.locked) return "The city is locked by the DM.";
    if (citizen.buildingId === "builders_guild" && assignment?.constructionName) {
      return `Builders are locked while ${assignment.constructionName} is under construction.`;
    }
    return null;
  }

  function actionDisabledReason(citizen: CitizenWithDetails): string | null {
    if (citizen.status === "dead") return "Deceased citizens cannot be assigned to work.";
    if (citizen.role === "notable") return "Notable citizens are managed by the DM.";
    if (citizen.away) return "This citizen is away from town.";
    if (citizen.status === "injured") return "This citizen is recovering from injury.";
    if (citizen.age < 14) return "This citizen is too young to work.";
    if (citizenTypeLabel(citizen) === "Elder") return "This citizen is retired.";
    if (!canWork(citizen)) return "This citizen cannot work.";
    if (!assignment) return "Loading available workplaces…";
    return assignmentLock(citizen);
  }

  const profileCitizen = citizens.find((c) => c.id === profileId);
  const editingCitizen = citizens.find((c) => c.id === editingId && canWork(c));

  /* Escape key */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && editingId === null && profileId === null && !document.querySelector("[popover]:popover-open")) onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose, editingId, profileId]);

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  /* Filtering + sorting */
  const byFilter  = applyFilter(citizens, filter);
  const bySearch  = search.trim()
    ? byFilter.filter((c) =>
        `${c.firstName} ${c.lastName}`.toLowerCase().includes(search.trim().toLowerCase())
      )
    : byFilter;
  const visible = sortCitizens(bySearch, sortKey, sortDir);

  return (
    /* ── Backdrop ── */
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(8,5,2,0.82)", backdropFilter: "blur(2px)" }}
      onClick={onClose}
    >
      {/* ── Panel ── */}
      <div
        className="relative flex flex-col"
        style={{
          width: isMobile ? "100vw" : "min(960px, 96vw)",
          height: isMobile ? "100vh" : undefined,
          maxHeight: isMobile ? "100vh" : "88vh",
          background: PARCHMENT,
          border: isMobile ? "none" : "1px solid rgba(139,106,48,0.45)",
          boxShadow: isMobile ? "none" : "0 24px 80px rgba(0,0,0,0.8), 0 0 0 4px rgba(139,106,48,0.10), inset 0 1px 0 rgba(255,255,255,0.5)",
          borderRadius: isMobile ? 0 : "3px",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Close button ── */}
        <button
          onClick={onClose}
          aria-label="Close"
          style={{
            position: "absolute",
            top: "12px",
            right: "14px",
            background: "none",
            border: "none",
            cursor: "pointer",
            color: GOLD,
            fontSize: "20px",
            lineHeight: 1,
            padding: "4px 6px",
            zIndex: 1,
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = INK)}
          onMouseLeave={(e) => (e.currentTarget.style.color = GOLD)}
        >
          ✕
        </button>

        {/* ── Header ── */}
        <div style={{ padding: isMobile ? "14px 14px 0" : "22px 32px 0", flexShrink: 0 }}>
          {/* Top ornament rule — desktop only */}
          {!isMobile && (
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
              <div style={{ flex: 1, height: "1px", background: `linear-gradient(90deg, transparent, ${GOLD}80)` }} />
              <span style={{ color: GOLD, fontSize: "10px", letterSpacing: "0.25em", opacity: 0.7 }}>✦ ✦ ✦</span>
              <div style={{ flex: 1, height: "1px", background: `linear-gradient(90deg, ${GOLD}80, transparent)` }} />
            </div>
          )}

          <h1 style={{
            fontFamily: "var(--font-cinzel), serif",
            fontSize: isMobile ? 16 : "clamp(18px, 3.5vw, 26px)",
            color: INK,
            letterSpacing: "0.08em",
            lineHeight: 1.1,
            margin: "0 0 4px",
            textAlign: "center",
          }}>
            Citizens of Leilon
          </h1>

          <p style={{
            fontFamily: "var(--font-cinzel), serif",
            fontSize: isMobile ? 9 : 10,
            color: INK_MUTED,
            letterSpacing: "0.12em",
            textAlign: "center",
            fontStyle: "italic",
            margin: isMobile ? "0 0 8px" : "0 0 12px",
          }}>
            {stats ? `${stats.total} souls recorded` : "Consulting the ledger…"}
            {!isMobile && " · Register of Named Persons"}
          </p>

          {/* Bottom ornament rule — desktop only */}
          {!isMobile && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
              <div style={{ flex: 1, height: "1px", background: `${GOLD}40` }} />
              <div style={{ height: "4px", width: "4px", borderRadius: "50%", background: GOLD, opacity: 0.6 }} />
              <div style={{ flex: 1, height: "1px", background: `${GOLD}40` }} />
            </div>
          )}

          {/* Stats row */}
          {stats && (
            <div
              style={{
                display: "flex",
                gap: "6px",
                marginBottom: isMobile ? 8 : 14,
                flexWrap: isMobile ? "nowrap" : "wrap",
                justifyContent: isMobile ? "flex-start" : "center",
                overflowX: isMobile ? "auto" : "visible",
                marginInline: isMobile ? -14 : 0,
                paddingInline: isMobile ? 14 : 0,
              }}
            >
              <StatPill label="Living"   value={stats.total}    active={filter === "all"}      onClick={() => setFilter("all")}      />
              <StatPill label="Healthy"  value={stats.healthy}  color="#3a7a3a" />
              <StatPill label="Injured"  value={stats.injured}  color="#8b3020" active={filter === "injured"}   onClick={() => setFilter("injured")}  />
              <StatPill label="Deceased" value={stats.deceased} color="#777"    active={filter === "deceased"}  onClick={() => setFilter("deceased")} />
              {(stats.away ?? 0) > 0 && (
                <StatPill label="Away"   value={stats.away}     color="#4a6a9a" active={filter === "away"}      onClick={() => setFilter("away")}     />
              )}
              <StatPill label="Working"  value={stats.working}                  active={filter === "working"}   onClick={() => setFilter("working")}  />
              <StatPill label="Free"     value={stats.free}                     active={filter === "idle"}      onClick={() => setFilter("idle")}     />
              <StatPill label="Notable"  value={stats.notables} color={GOLD}    active={filter === "notable"}   onClick={() => setFilter("notable")}  />
            </div>
          )}
        </div>

        {/* ── Filters + Search ── */}
        <div style={{
          padding: isMobile ? "0 14px 8px" : "0 32px 10px",
          borderBottom: `1px solid ${BORDER}`,
          flexShrink: 0,
        }}>
          {/* Filter chips */}
          <div style={{
            display: "flex",
            gap: 5,
            marginBottom: isMobile ? 8 : 10,
            flexWrap: isMobile ? "nowrap" : "wrap",
            overflowX: isMobile ? "auto" : "visible",
            marginInline: isMobile ? -14 : 0,
            paddingInline: isMobile ? 14 : 0,
          }}>
            {FILTERS.map((f) => (
              <FilterChip
                key={f.key}
                label={f.label}
                active={filter === f.key}
                onClick={() => setFilter(f.key)}
              />
            ))}
          </div>

          {/* Search */}
          <div style={{ position: "relative" }}>
            <span style={{
              position: "absolute",
              left: "10px",
              top: "50%",
              transform: "translateY(-50%)",
              fontSize: "12px",
              color: INK_MUTED,
              pointerEvents: "none",
              userSelect: "none",
            }}>
              ⚲
            </span>
            <input
              type="text"
              placeholder="Search by name…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: "100%",
                padding: "6px 10px 6px 28px",
                fontSize: "12px",
                fontFamily: "Georgia, 'Times New Roman', serif",
                color: INK,
                background: "rgba(255,255,255,0.45)",
                border: `1px solid ${BORDER}`,
                borderRadius: "3px",
                outline: "none",
                boxSizing: "border-box",
              }}
              onFocus={(e) => (e.currentTarget.style.borderColor = `${GOLD}80`)}
              onBlur={(e)  => (e.currentTarget.style.borderColor = BORDER)}
            />
          </div>
        </div>

        <div aria-live="polite" style={{ padding: assignment?.locked || notice || error ? "8px 16px" : 0, fontSize: 12, color: INK_MUTED }}>
          {assignment?.locked && <div>The city is locked by the DM.</div>}
          {notice && <div role="status" style={{ marginTop: 4 }}>{notice}</div>}
          {error && <div role="alert" style={{ marginTop: 4, color: "#8b3020" }}>{error}</div>}
        </div>

        {/* ── Column headers (desktop only) ── */}
        {!isMobile && !loading && visible.length > 0 && (
          <div style={{
            display: "grid",
            gridTemplateColumns: COLS,
            gap: "12px",
            padding: "5px 16px",
            borderBottom: `1px solid ${BORDER}`,
            background: "rgba(139,106,32,0.04)",
            flexShrink: 0,
          }}>
            <SortHeader label="Name & Background" sortKey="name"     currentKey={sortKey} currentDir={sortDir} onClick={() => handleSort("name")}     />
            <SortHeader label="Role"              sortKey="role"     currentKey={sortKey} currentDir={sortDir} onClick={() => handleSort("role")}     />
            <SortHeader label="Status"            sortKey="status"   currentKey={sortKey} currentDir={sortDir} onClick={() => handleSort("status")}   />
            <SortHeader label="Location"          sortKey="location" currentKey={sortKey} currentDir={sortDir} onClick={() => handleSort("location")} align="right" />
            <span className="sr-only">Actions</span>
          </div>
        )}

        {/* ── Citizens list ── */}
        <div style={{ flex: 1, overflowY: "auto", flexShrink: 1 }}>
          {loading && (
            <p style={{
              textAlign: "center",
              color: INK_MUTED,
              fontStyle: "italic",
              fontSize: "13px",
              marginTop: "48px",
              fontFamily: "Georgia, 'Times New Roman', serif",
            }}>
              Consulting the ledgers of Leilon…
            </p>
          )}

          {!loading && visible.length === 0 && (
            <p style={{
              textAlign: "center",
              color: INK_MUTED,
              fontStyle: "italic",
              fontSize: "13px",
              marginTop: "48px",
              fontFamily: "Georgia, 'Times New Roman', serif",
            }}>
              No citizens match these criteria.
            </p>
          )}

          {!loading && visible.length > 0 && (
            <div>
              {visible.map((c, i) => (
                <CitizenRow
                  key={c.id}
                  citizen={c}
                  index={i}
                  compact={isMobile}
                  actionDisabledReason={actionDisabledReason(c)}
                  saving={savingId !== null}
                  onChangeLocation={() => { setError(null); setEditingId(c.id); }}
                  onUnassign={() => void assignCitizen(c, "")}
                  onViewProfile={() => setProfileId(c.id)}
                />
              ))}
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        {!loading && (
          <div style={{
            padding: "8px 16px",
            borderTop: `1px solid ${BORDER}`,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexShrink: 0,
            background: "rgba(139,106,32,0.03)",
          }}>
            <span style={{ fontSize: "9px", color: INK_MUTED, fontStyle: "italic", fontFamily: "Georgia, 'Times New Roman', serif" }}>
              Showing {visible.length} of {citizens.length} citizens
            </span>
            <span style={{
              fontSize: "9px",
              color: INK_MUTED,
              fontFamily: "var(--font-cinzel), serif",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}>
              Town Registrar · Leilon
            </span>
          </div>
        )}
      </div>
      {profileCitizen && <CitizenProfile
        key={profileCitizen.id} citizen={profileCitizen} professionsEnabled={professionsEnabled}
        isDm={isDm} constructionName={assignment?.constructionName ?? null}
        workplaceAvailable={!!assignment?.locations.some((b) => b.id === profileCitizen.buildingId && !b.unavailableReason)}
        onClose={() => setProfileId(null)} onViewCitizen={setProfileId}
      />}
      {editingCitizen && assignment && (
        <WorkLocationPicker
          citizen={editingCitizen}
          professionsEnabled={professionsEnabled}
          assignment={assignment}
          lockReason={assignmentLock(editingCitizen)}
          saving={savingId !== null}
          error={error}
          onClose={() => setEditingId(null)}
          onAssign={(id) => void assignCitizen(editingCitizen, id ?? "")}
        />
      )}
    </div>
  );
}
