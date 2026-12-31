"use client";

import { useTranslation } from "@/lib/i18n";
import { useCallback, useEffect, useState } from "react";
import { useCityUpdate } from "@/lib/sseClient";
import { useIsMobile } from "@/lib/useMediaQuery";
import type { CitizenAssignmentOptions, CitizenWithDetails } from "@/lib/types";
import { canWork, citizenLocationLabel, citizenTypeLabel } from "@/lib/names";
import { ArrowDownUp } from "lucide-react";
import CivicFilters from "./CivicFilters";
import styles from "./CivicEntries.module.css";
import { CitizenActions, CitizenPortrait, WorkLocationPicker, useWorkplace } from "./CitizenActions";
import CivicModal from "./CivicModal";
import CitizenProfile from "./CitizenProfile";
import CitizenStatusBadge from "./CitizenStatusBadge";
import { ancestry, RACIAL, TRAITS } from "@/lib/traits";
import { citizenRoleLabel } from "@/lib/trades";


/* ─── Types ──────────────────────────────────────────────────────── */

interface CitizenStats {
  total: number;
  healthy: number;
  exhausted: number;
  injured: number;
  deceased: number;
  away: number;
  working: number;
  free: number;
  elders: number;
  children: number;
  notables: number;
}

interface CitizensOverlayProps {
  onClose: () => void;
}

/* ─── Filter definitions ─────────────────────────────────────────── */

type FilterKey = keyof CitizenStats;

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "total", label: "Living" },
  { key: "notables", label: "Notable" },
  { key: "working", label: "Working" },
  { key: "free", label: "Free" },
  { key: "children", label: "Children" },
  { key: "elders", label: "Elders" },
  { key: "healthy", label: "Healthy" },
  { key: "exhausted", label: "Exhausted" },
  { key: "injured", label: "Injured" },
  { key: "away", label: "Away" },
  { key: "deceased", label: "Deceased" },
];

function applyFilter(citizens: CitizenWithDetails[], filter: FilterKey): CitizenWithDetails[] {
  switch (filter) {
    case "notables":  return citizens.filter((c) => c.role === "notable" && c.status !== "dead");
    case "working":  return citizens.filter((c) => !!c.buildingId && canWork(c));
    case "free":     return citizens.filter((c) => !c.buildingId && canWork(c));
    case "children": return citizens.filter((c) => citizenTypeLabel(c) === "Child" && c.status !== "dead");
    case "elders":   return citizens.filter((c) => citizenTypeLabel(c) === "Elder" && c.status !== "dead");
    case "healthy":  return citizens.filter((c) => c.status === "healthy");
    case "exhausted":  return citizens.filter((c) => c.status === "exhausted");
    case "injured":  return citizens.filter((c) => c.status === "injured");
    case "away":     return citizens.filter((c) => c.away === 1 && c.status !== "dead");
    case "deceased": return citizens.filter((c) => c.status === "dead");
    default:         return citizens.filter((c) => c.status !== "dead");
  }
}

/* ─── Sort ───────────────────────────────────────────────────────── */

type SortKey = "name" | "role" | "status" | "location";
type SortDir = "asc" | "desc";

function sortCitizens(citizens: CitizenWithDetails[], key: SortKey, dir: SortDir, tr: ReturnType<typeof useTranslation>, notablesFirst = true): CitizenWithDetails[] {
  return [...citizens].sort((a, b) => {
    let cmp = 0;
    switch (key) {
      case "name":
        if (notablesFirst && a.role === "notable" && b.role !== "notable") return -1;
        if (notablesFirst && b.role === "notable" && a.role !== "notable") return  1;
        cmp = a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName);
        break;
      case "role": {
        cmp = tr.individual(citizenRoleLabel(a), a.gender).localeCompare(tr.individual(citizenRoleLabel(b), b.gender));
        break;
      }
      case "status": {
        const order: Record<string, number> = { healthy: 0, exhausted: 1, injured: 2, dead: 3 };
        cmp = (order[a.status] ?? 0) - (order[b.status] ?? 0);
        break;
      }
      case "location":
        cmp = tr(citizenLocationLabel(a)).localeCompare(tr(citizenLocationLabel(b)));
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

const COLS = "minmax(0, 1fr) minmax(0, clamp(150px, 22%, 220px)) 90px minmax(0, 160px) 28px";

/* ─── Sub-components ─────────────────────────────────────────────── */

function TypeBadge({ label, isNotable }: { label: string; isNotable: boolean }) {
  const tr = useTranslation();
  const color = isNotable ? GOLD : INK_MUTED;
  const bg    = isNotable ? "rgba(139,106,32,0.12)" : "rgba(139,106,32,0.06)";

  return (
    <span className={styles.category} style={{
      marginLeft: 0,
      maxWidth: "100%",
      overflowWrap: "anywhere",
      color,
      background: bg,
      border: `1px solid ${isNotable ? "rgba(139,106,32,0.35)" : BORDER}`,
      padding: "2px 7px",
      borderRadius: "2px",
      whiteSpace: "normal",
    }}>
      {tr(label)}
    </span>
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
  const tr = useTranslation();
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
      {tr(label)}
      <span style={{ opacity: isActive ? 0.9 : 0.3, fontSize: "7px" }}>
        {isActive && currentDir === "desc" ? "▼" : "▲"}
      </span>
    </button>
  );
}

function CitizenRow({ citizen, index, compact = false, locked, actionDisabledReason, saving, onChangeLocation, onUnassign, onViewProfile }: {
  citizen: CitizenWithDetails;
  index: number;
  compact?: boolean;
  locked: boolean;
  actionDisabledReason: string | null;
  saving: boolean;
  onChangeLocation: () => void;
  onUnassign: () => void;
  onViewProfile: () => void;
}) {
  const tr = useTranslation();
  const isConcealed = citizen.concealed === 1;
  const isAway      = citizen.away === 1;
  const isNotable   = citizen.role === "notable";
  const isInjured   = citizen.status === "injured";
  const isDeceased  = citizen.status === "dead";

  const roleLabel = citizenRoleLabel(citizen);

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

  const assignment = citizenLocationLabel(citizen);
  const portraitSize = 36;
  const actions = <CitizenActions citizen={citizen} locked={locked} disabledReason={actionDisabledReason} saving={saving} onChangeLocation={onChangeLocation} onUnassign={onUnassign} onViewProfile={onViewProfile} />;

  if (compact) {
    // Mobile layout: portrait + stacked text. Name on top (truncates),
    // then race/age, then a row of chips (type · status · location).
    return (
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: "10px",
          padding: "14px 16px",
          background: rowBg,
          borderBottom: `1px solid ${BORDER}`,
        }}
      >
        <CitizenPortrait citizen={citizen} size={portraitSize} concealed={isConcealed} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <button type="button" className={styles.main + " citizen-name-button"} onClick={onViewProfile} style={{
            display: "block", width: "100%", textAlign: "left",
            fontWeight: 700,
            color: nameColor,
            lineHeight: 1.25,
            whiteSpace: "normal",
            overflowWrap: "anywhere",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}>
            {isConcealed ? "???" : `${citizen.firstName} ${citizen.lastName}`}
            {isNotable && !isConcealed && (
              <span style={{ marginLeft: 6, fontSize: 9, color: GOLD, verticalAlign: "middle", opacity: 0.8 }}>✦</span>
            )}
          </button>
          <div className={styles.description}>
            {isConcealed ? tr("??? · ?? yrs") : tr.race(citizen.race) + " · " + tr.age(citizen.age)}
            {!isConcealed && citizen.spouseName && (
              <span style={{ marginLeft: 8, opacity: 0.7 }}>♥ {citizen.spouseName}</span>
            )}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 5, alignItems: "center" }}>
            <TypeBadge label={tr.individual(roleLabel, citizen.gender)} isNotable={isNotable} />
            <CitizenStatusBadge offDuty={citizen.offDuty} gender={citizen.gender} status={citizen.status} away={citizen.away} />
            <span className={styles.date + " citizen-location-label"}>{tr(assignment)}</span>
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
          <button type="button" className={styles.main + " citizen-name-button"} onClick={onViewProfile} style={{
            display: "block", width: "100%", textAlign: "left",
            fontWeight: 700,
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
          <div className={styles.description}>
            {isConcealed ? tr("??? · ?? yrs") : tr.race(citizen.race) + " · " + tr.age(citizen.age)}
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
        <TypeBadge label={tr.individual(roleLabel, citizen.gender)} isNotable={isNotable} />
      </div>

      {/* Col 3: status badge */}
      <div style={{ display: "flex", alignItems: "center" }}>
        <CitizenStatusBadge offDuty={citizen.offDuty} gender={citizen.gender} status={citizen.status} away={citizen.away} />
      </div>

      {/* Col 4: location */}
      <div style={{ minWidth: 0, display: "flex", alignItems: "center", justifyContent: "flex-end" }}>
        <span className={styles.date + " citizen-location-label"}>{tr(assignment)}</span>
      </div>
      {actions}
    </div>
  );
}

/* ─── Main overlay ───────────────────────────────────────────────── */

export default function CitizensOverlay({ onClose }: CitizensOverlayProps) {
  const tr = useTranslation();
  const isMobile = useIsMobile();
  const [citizens, setCitizens] = useState<CitizenWithDetails[]>([]);
  const [stats, setStats] = useState<CitizenStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterKey>("total");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [assignment, setAssignment] = useState<CitizenAssignmentOptions | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [profileId, setProfileId] = useState<number | null>(null);
  const [professionsEnabled, setProfessionsEnabled] = useState(false);
  const [isDm, setIsDm] = useState(false);

  /* Fetch */
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/citizens");
      if (!r.ok) throw new Error("Could not load citizens. Please try again.");
      const d = (await r.json()) as { citizens: CitizenWithDetails[]; stats: CitizenStats; assignment: CitizenAssignmentOptions; professionsEnabled: boolean; isDm: boolean };
      setLoadError(null);
      setCitizens(d.citizens);
      setStats(d.stats);
      setAssignment(d.assignment);
      setProfessionsEnabled(d.professionsEnabled);
      setIsDm(d.isDm);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Could not load citizens.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useCityUpdate(load);

  const { savingId, error: workError, notice, editingId, startEditing, closePicker, assignCitizen, actionDisabledReason } = useWorkplace(assignment, load);
  const error = loadError ?? workError;
  const profileCitizen = citizens.find((c) => c.id === profileId);
  const editingCitizen = citizens.find((c) => c.id === editingId && canWork(c));

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  /* Filtering + sorting */
  const byFilter = applyFilter(citizens, filter);
  const query = search.trim().toLowerCase();
  const bySearch = query
    ? byFilter.filter((c) =>
        (!c.concealed && `${c.firstName} ${c.lastName}`.toLowerCase().includes(query)) ||
        tr(citizenLocationLabel(c)).toLowerCase().includes(query) ||
        tr.individual(citizenRoleLabel(c), c.gender).toLowerCase().includes(query) ||
        (!c.concealed && [RACIAL[ancestry(c)].name, ...c.traits.filter(t => t.revealed).map(t => TRAITS[t.id].name)]
          .some(label => tr(label).toLowerCase().includes(query)))
      )
    : byFilter;
  const visible = sortCitizens(bySearch, sortKey, sortDir, tr, !isMobile);

  return (
    <CivicModal navigation className="civic-ledger" title={tr("Citizens of Leilon")} subtitle={stats ? tr.format("{0} souls recorded · Register of Named Persons", stats.total) : tr("Consulting the ledger…")} onClose={onClose}>
        <CivicFilters<FilterKey> subject={tr("citizens")}
          options={FILTERS.map((option) => ({ ...option, count: stats?.[option.key] }))}
          groups={[
            {label: tr.language === "pl" ? "Wiek" : "Age", resetKey: "total", keys: ["children","elders"]},
            {label: tr("Status"), resetKey: "total", keys: ["healthy","exhausted","injured","away","deceased"]},
          ]}
          active={filter} onSelect={setFilter}
          searchAction={isMobile && <label className="mobile-citizen-sort">
            <ArrowDownUp size={18} aria-hidden />
            <select aria-label={tr("Sort citizens")} value={`${sortKey}-${sortDir}`} onChange={(event) => { const [key, dir] = event.target.value.split("-"); setSortKey(key as SortKey); setSortDir(dir as SortDir); }}><option value="name-asc">{tr("Surname A–Z")}</option><option value="name-desc">{tr("Surname Z–A")}</option><option value="location-asc">{tr("Location")}</option><option value="role-asc">{tr("Role")}</option></select>
          </label>}
          search={search} onSearch={setSearch} placeholder={tr("Name, location, role or trait…")} />

        <div aria-live="polite" style={{ padding: notice || error ? "8px 16px" : 0, fontSize: 12, color: INK_MUTED }}>
          {notice && <div role="status" style={{ marginTop: 4 }}>{tr(notice)}</div>}
          {error && <div role="alert" style={{ marginTop: 4, color: "#8b3020" }}>{tr(error)}</div>}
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
            <SortHeader label={tr("Name & Background")} sortKey="name"     currentKey={sortKey} currentDir={sortDir} onClick={() => handleSort("name")}     />
            <SortHeader label={tr("Role")}              sortKey="role"     currentKey={sortKey} currentDir={sortDir} onClick={() => handleSort("role")}     />
            <SortHeader label={tr("Status")}            sortKey="status"   currentKey={sortKey} currentDir={sortDir} onClick={() => handleSort("status")}   />
            <SortHeader label={tr("Location")}          sortKey="location" currentKey={sortKey} currentDir={sortDir} onClick={() => handleSort("location")} align="right" />
            <span className="sr-only">{tr("Actions")}</span>
          </div>
        )}

        {/* ── Citizens list ── */}
        <div className={styles.records}>
          {loading && (
            <p style={{
              textAlign: "center",
              color: INK_MUTED,
              fontStyle: "italic",
              fontSize: "13px",
              marginTop: "48px",
              fontFamily: "var(--font-im-fell), Georgia, serif",
            }}>
              {tr("Consulting the ledgers of Leilon…")}
            </p>
          )}

          {!loading && visible.length === 0 && (
            <p style={{
              textAlign: "center",
              color: INK_MUTED,
              fontStyle: "italic",
              fontSize: "13px",
              marginTop: "48px",
              fontFamily: "var(--font-im-fell), Georgia, serif",
            }}>
              {tr("No citizens match these criteria.")}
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
                  locked={!!assignment?.locked}
                  actionDisabledReason={actionDisabledReason(c)}
                  saving={savingId !== null}
                  onChangeLocation={() => startEditing(c.id)}
                  onUnassign={() => void assignCitizen(c, null)}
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
            <span style={{ fontSize: "9px", color: INK_MUTED, fontStyle: "italic", fontFamily: "var(--font-im-fell), Georgia, serif" }}>
              {tr("Showing")} {visible.length} {tr("of")} {citizens.length} {tr("citizens")}
            </span>
            <span style={{
              fontSize: "9px",
              color: INK_MUTED,
              fontFamily: "var(--font-cinzel), serif",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}>
              {tr("Town Registrar · Leilon")}
            </span>
          </div>
        )}
      {profileCitizen && <CitizenProfile
        key={profileCitizen.id} citizen={profileCitizen} professionsEnabled={professionsEnabled}
        isDm={isDm} assignment={assignment} onRefresh={load} constructionName={assignment?.constructionName ?? null}
        workplaceAvailable={!!assignment?.locations.some((b) => b.id === profileCitizen.buildingId && !b.unavailableReason)}
        onClose={() => setProfileId(null)} onViewCitizen={setProfileId}
      />}
      {editingCitizen && assignment && (
        <WorkLocationPicker
          citizen={editingCitizen}
          professionsEnabled={professionsEnabled}
          assignment={assignment}
          lockReason={actionDisabledReason(editingCitizen)}
          saving={savingId !== null}
          error={error}
          onClose={closePicker}
          onAssign={(id) => void assignCitizen(editingCitizen, id)}
        />
      )}
    </CivicModal>
  );
}
