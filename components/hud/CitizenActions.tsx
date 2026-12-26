"use client";

import { useTranslation } from "@/lib/i18n";
import { useEffect, useId, useRef, useState } from "react";
import { usePortraitUrl } from "@/lib/sseClient";
import { canWork, citizenTypeLabel } from "@/lib/names";
import { tradeForBuilding, tradeLevel } from "@/lib/trades";
import type { CitizenAssignmentOptions, CitizenWithDetails } from "@/lib/types";
import CivicModal from "./CivicModal";
import { ContactRound, ArrowRightLeft, Check, MapPin, MoreHorizontal, Unlink } from "lucide-react";

const GOLD = "#8b6a20";
const INK_MUTED = "#6b5035";

export function useWorkplace(assignment: CitizenAssignmentOptions | null, reload: () => Promise<void>) {
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);

  async function assignCitizen(citizen: CitizenWithDetails, buildingId: string | null) {
    if (assignment?.locked || savingId !== null || actionDisabledReason(citizen)) return;
    setSavingId(citizen.id);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/citizens", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ citizenId: citizen.id, buildingId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not change location.");
      const location = assignment?.locations.find((b) => b.id === buildingId)?.name;
      setNotice(`${citizen.firstName} ${citizen.lastName}: ${location ?? "Unassigned"}.`);
      setEditingId(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not change location. Please try again.");
    } finally {
      await reload();
      setSavingId(null);
    }
  }

  function assignmentLock(citizen: CitizenWithDetails) {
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

  function startEditing(id: number) {
    setError(null);
    setNotice(null);
    setEditingId(id);
  }

  return { savingId, error, notice, editingId, startEditing, closePicker: () => setEditingId(null), assignCitizen, actionDisabledReason };
}

export function CitizenActions({ citizen, disabledReason, locked, saving, onChangeLocation, onUnassign, onViewProfile }: {
  citizen: CitizenWithDetails;
  disabledReason: string | null;
  locked: boolean;
  saving: boolean;
  onChangeLocation: () => void;
  onUnassign: () => void;
  onViewProfile?: () => void;
}) {
  const tr = useTranslation();
  const menuId = useId();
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
        className={onViewProfile ? "citizen-actions-trigger" : "civic-modal-close"}
        aria-label={tr.format("Actions for {0}", name)}
        aria-haspopup="menu"
        aria-controls={menuId}
        aria-expanded={open}
        onClick={showMenu}
      >
        <MoreHorizontal size={18} />
      </button>
      <div
        ref={menuRef}
        id={menuId}
        popover="auto"
        role="menu"
        aria-label={tr.format("Actions for {0}", name)}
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
        {onViewProfile && <button type="button" role="menuitem" onClick={() => run(onViewProfile)}><ContactRound size={14} /> {tr("View profile")}</button>}
        <button type="button" role="menuitem" disabled={locked || saving || !!disabledReason} onClick={() => run(onChangeLocation)}>
          <ArrowRightLeft size={14} /> {citizen.buildingId ? tr("Change workplace") : tr("Assign workplace")}
        </button>
        {canWork(citizen) && citizen.buildingId && (
          <button type="button" role="menuitem" disabled={locked || saving || !!disabledReason} onClick={() => run(onUnassign)}>
            <Unlink size={14} /> {tr("Unassign from workplace")}
          </button>
        )}
        {disabledReason && <p className="citizen-actions-reason">{tr(disabledReason)}</p>}
        {saving && <p className="citizen-actions-reason" role="status">{tr("Saving…")}</p>}
      </div>
    </div>
  );
}

export function CitizenPortrait({ citizen, size = 44, concealed = false }: { citizen: CitizenWithDetails; size?: number; concealed?: boolean }) {
  const tr = useTranslation();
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

export function WorkLocationPicker({ citizen, assignment, lockReason, saving, error, onClose, onAssign, professionsEnabled }: {
  citizen: CitizenWithDetails;
  assignment: CitizenAssignmentOptions;
  lockReason: string | null;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onAssign: (buildingId: string | null) => void;
  professionsEnabled: boolean;
}) {
  const tr = useTranslation();
  const options = [
    ...assignment.locations.map((location) => ({
      id: location.id as string | null,
      name: location.name,
      detail: location.unavailableReason ?? `${tr.format("{0} of {1} positions filled", location.workers, location.capacity)}${location.lacksMaterials ? tr(" · No materials") : ""}${(() => { const trade = tradeForBuilding(location.id); return trade ? ` · ${tr.individual(tradeLevel(citizen[trade.field]).name, citizen.gender)} ${Math.round(tradeLevel(citizen[trade.field]).efficiency * 100)}%${professionsEnabled ? "" : tr(" when enabled")}` : ""; })()}`,
      available: location.capacity - location.workers,
      blocked: !!location.unavailableReason || location.workers >= location.capacity,
    })),
    { id: null, name: "Unassigned", detail: "Release from the current workplace", available: 0, blocked: false },
  ];

  return (
    <CivicModal title={tr("Choose a workplace")} className="civic-workplace-modal"
      subtitle={tr.format("{0} {1} · Currently: {2}", citizen.firstName, citizen.lastName, tr(citizen.buildingName ?? "Unassigned"))}
      leading={<CitizenPortrait citizen={citizen} size={40} />} closeLabel={tr("Close location picker")} onClose={onClose}>
      <div className="citizen-location-options">
        {options.map((option) => {
          const current = citizen.buildingId === option.id;
          const disabled = assignment.locked || saving || !!lockReason || option.blocked || current;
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
                <span style={{ display: "block", fontSize: 15, fontWeight: 700 }}>{tr(option.name)}</span>
                <span style={{ display: "block", fontSize: 11, color: INK_MUTED, marginTop: 2 }}>{tr(option.detail)}</span>
              </span>
              <span style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 5, flexShrink: 0 }}>
                {current ? <><Check size={14} /> {tr("Current")}</> : option.blocked ? (option.available <= 0 ? tr("Full") : tr("Unavailable")) : option.id ? tr.format("{0} free", option.available) : tr("Release")}
              </span>
            </button>
          );
        })}
      </div>
      <footer className="civic-modal-footer" aria-live="polite" style={{ color: error ? "#8b3020" : undefined }}>
        {error ? <span role="alert">{tr(error)}</span> : assignment.locked ? null : tr(lockReason ?? (saving ? "Moving citizen…" : "Select a workplace to move this citizen immediately."))}
      </footer>
    </CivicModal>
  );
}
