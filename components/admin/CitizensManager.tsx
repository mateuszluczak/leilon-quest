"use client";
import { useTranslation } from "@/lib/i18n";
import { PALISADE_PROJECT } from "@/lib/gates";

import { useCallback, useEffect, useRef, useState } from "react";
import CitizenTraitsEditor from "./CitizenTraitsEditor";
import { ancestry, RACIAL, RACES, TRAITS, recoveryPercent } from "@/lib/traits";
import type { Citizen } from "@/lib/schema";
import CitizenMemoriesEditor from "./CitizenMemoriesEditor";
import CitizenRelationshipsEditor from "./CitizenRelationshipsEditor";
import CitizenExperienceEditor from "./CitizenExperienceEditor";
import type { Experience } from "@/lib/trades";
import { usePortraitUrl, useCityUpdate } from "@/lib/sseClient";
import { Dices } from "lucide-react";
import { type Race, type Gender, canWork, citizenTypeLabel, rollRace, rollGender, rollAge, rollRole, pickFirstName, pickLastName } from "@/lib/names";
import { BUILDING_BLUEPRINTS, type Level } from "@/lib/game-data";
import type { BuildingWithNpcs } from "@/lib/types";

// ── Types ──────────────────────────────────────────────────────────

interface CitizenRow extends Experience, Pick<Citizen, "traits" | "racialOverride" | "walkingSprite"> {
  id: number;
  firstName: string;
  lastName: string;
  race: string;
  gender: string;
  age: number;
  status: string;
  role: string;
  buildingId: string | null;
  buildingName: string | null;
  spouseId: number | null;
  spouseName: string | null;
  npcRole: string | null;
  notes: string | null;
  portrait: string | null;
  description: string | null; descriptionPl?: string | null;
  deceasedDate: string | null;
  concealed: number;
  away: number;
  draft: number;
}

interface CitizenStats {
  total: number;
  healthy: number;
  exhausted: number;
  injured: number;
  deceased: number;
  working: number;
  free: number;
  elders: number;
  children: number;
  notables: number;
}

interface CitizensManagerProps {
  buildings: BuildingWithNpcs[];
  cityDate: string;
  onAction: (url: string, body: object) => Promise<void>;
}

type FilterTab = "all" | "living" | "can_work" | "working" | "idle" | "exhausted" | "injured" | "notable" | "away" | "other" | "deceased";

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: "all",      label: "All" },
  { id: "living",   label: "Living" },
  { id: "can_work", label: "Can Work" },
  { id: "working",  label: "Working" },
  { id: "idle",     label: "Idle" },
  { id: "exhausted",  label: "Exhausted" },
  { id: "injured",  label: "Injured" },
  { id: "notable",  label: "Notable" },
  { id: "away",     label: "Away" },
  { id: "other",    label: "Other" },
  { id: "deceased", label: "Deceased" },
];


// ── Helpers ────────────────────────────────────────────────────────

function isAdult(citizen: CitizenRow) {
  return citizen.age >= 18 && citizen.age <= 64;
}

function matchesFilter(citizen: CitizenRow, tab: FilterTab): boolean {
  const dead = citizen.status === "dead";
  switch (tab) {
    case "all":      return true;
    case "living":   return !dead;
    case "can_work": return canWork(citizen);
    case "working":  return canWork(citizen) && citizen.buildingId !== null;
    case "idle":     return canWork(citizen) && citizen.buildingId === null;
    case "exhausted":  return citizen.status === "exhausted";
    case "injured":  return citizen.status === "injured";
    case "notable":  return citizen.role === "notable" && !dead;
    case "away":     return citizen.away === 1 && !dead;
    case "other":
      return !dead && !citizen.away && (
        citizenTypeLabel(citizen) === "Elder" ||
        citizenTypeLabel(citizen) === "Child"
      );
    case "deceased": return dead;
    default: return true;
  }
}

// ── Assignable buildings ───────────────────────────────────────────

function getAssignableBuildings(buildings: BuildingWithNpcs[]) {
  return buildings.filter((b) => {
    if (b.level === "ruined") return false;
    const bp = BUILDING_BLUEPRINTS[b.id];
    if (!bp) return false;
    return bp[b.level as Level].workersMax > 0;
  });
}

function getWorkerSlots(building: BuildingWithNpcs): { current: number; max: number } {
  const bp = BUILDING_BLUEPRINTS[building.id];
  if (!bp) return { current: 0, max: 0 };
  return { current: building.workers, max: bp[building.level as Level].workersMax };
}

// ── Stat pill ──────────────────────────────────────────────────────

function StatPill({ label, value, accent }: { label: string; value: number; accent?: string }) {
  const tr = useTranslation();
  return (
    <div className="flex items-center gap-1.5 rounded-full border border-stone-700/60 bg-stone-900/60 px-3 py-1">
      <span className={`text-sm font-bold tabular-nums ${accent ?? "text-stone-200"}`}>{value}</span>
      <span className="text-xs text-stone-500">{tr(label)}</span>
    </div>
  );
}

// ── Add Citizen form ───────────────────────────────────────────────

interface AddFormState {
  firstName: string;
  lastName: string;
  race: Race;
  gender: Gender;
  age: string;
  role: string;
}

const BLANK_FORM: AddFormState = { firstName: "", lastName: "", race: "human", gender: "male", age: "20", role: "citizen" };

function AddCitizenForm({ citizens, onAdded }: { citizens: CitizenRow[]; onAdded: () => void }) {
  const tr = useTranslation();
  const [form, setForm] = useState<AddFormState>(BLANK_FORM);
  const [draft, setDraft] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previous = useRef({ firstName: [] as string[], lastName: [] as string[] });

  function recent(field: "firstName" | "lastName") {
    const history = previous.current[field];
    if (form[field]) history.push(form[field]);
    if (history.length > 12) history.shift();
    return history;
  }

  function reroll(field: "firstName" | "lastName") {
    const value = field === "firstName"
      ? pickFirstName(form.race, form.gender, citizens, recent(field))
      : pickLastName(form.race, citizens, recent(field));
    setForm({ ...form, [field]: value });
  }

  function generateRandom() {
    const r = rollRace();
    const g = rollGender();
    const a = rollAge();
    setForm({
      firstName: pickFirstName(r, g, citizens, recent("firstName")),
      lastName:  pickLastName(r, citizens, recent("lastName")),
      race:   r,
      gender: g,
      age:    String(a),
      role:   rollRole(a, g),
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/citizens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: form.firstName || "Unknown",
          lastName:  form.lastName  || "Citizen",
          race:   form.race,
          gender: form.gender,
          age:    parseInt(form.age) || 20,
          role:   form.role,
          draft,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Failed to add citizen."); return; }
      setForm(BLANK_FORM);
      onAdded();
    } finally {
      setBusy(false);
    }
  }

  const field = "rounded border border-stone-700/60 bg-stone-800/80 px-2 py-1.5 text-xs text-stone-100 focus:border-amber-600/60 focus:outline-none";

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-stone-700/50 bg-stone-900/40 p-4 space-y-3">
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-bold uppercase tracking-widest text-stone-500">{tr("New Citizen")}</span>
        <button
          type="button"
          onClick={generateRandom}
          className="rounded-full border border-amber-700/50 px-3 py-1 text-xs font-semibold text-amber-400 hover:bg-amber-900/30 transition"
        >
          {tr("Generate Random")}
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["firstName", "lastName"] as const).map(key => {
          const label = key === "firstName" ? "First name" : "Last name";
          const action = "Roll " + label.toLowerCase();
          return (
            <div key={key} className="relative">
              <input
                className={`${field} w-40 pr-8`}
                placeholder={tr(label)}
                aria-label={tr(label)}
                value={form[key]}
                onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
              />
              <button type="button" title={tr(action)} aria-label={tr(action)}
                className="absolute inset-y-0 right-0 px-2 text-amber-500 hover:text-amber-300"
                onClick={() => reroll(key)}>
                <Dices size={15} />
              </button>
            </div>
          );
        })}
        <select className={field} value={form.race} onChange={(e) => setForm((f) => ({ ...f, race: e.target.value as Race }))}>
          {RACES.map((r) => <option key={r} value={r}>{tr(r)}</option>)}
        </select>
        <select className={field} value={form.gender} onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value as Gender }))}>
          <option value="male">{tr("Male")}</option>
          <option value="female">{tr("Female")}</option>
        </select>
        <input
          className={`${field} w-16`}
          type="number" min={0} max={120}
          placeholder={tr("Age")}
          value={form.age}
          onChange={(e) => setForm((f) => ({ ...f, age: e.target.value }))}
        />
        <select className={field} value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}>
          <option value="citizen">{tr("Citizen")}</option>
          <option value="notable">{tr("Notable")}</option>
        </select>
        <label className="flex items-center gap-1.5 cursor-pointer text-xs text-stone-400 hover:text-stone-200 select-none">
          <input
            type="checkbox"
            checked={draft}
            onChange={(e) => setDraft(e.target.checked)}
            className="accent-amber-600"
          />
          {tr("Save as draft")}
        </label>
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-amber-700 px-4 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-600 disabled:opacity-40"
        >
          {busy ? tr("Adding…") : draft ? tr("Save Draft") : tr("Add Citizen")}
        </button>
      </div>
      {error && <p className="text-xs text-red-400">{tr(error)}</p>}
    </form>
  );
}

// ── Main component ─────────────────────────────────────────────────

export default function CitizensManager({ buildings, cityDate: _cityDate, onAction }: CitizensManagerProps) {
  const tr = useTranslation();
  const [walkerNames, setWalkerNames] = useState<string[]>([]);
  const [citizens, setCitizens] = useState<CitizenRow[]>([]);
  const [stats, setStats] = useState<CitizenStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [locationFilter, setLocationFilter] = useState<string>("");
  const [addOpen, setAddOpen] = useState(false);
  const [sortOrder, setSortOrder] = useState("notable");

  const loadCitizens = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const res = await fetch("/api/citizens");
      if (res.ok) {
        const data = await res.json();
        setCitizens(data.citizens);
        setWalkerNames(data.walkingSprites ?? []);
        setStats(data.stats);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadCitizens(); }, [loadCitizens]);
  useCityUpdate(() => { void loadCitizens(false); });

  const handleAction = useCallback(
    async (url: string, body: object) => {
      await onAction(url, body);
      await loadCitizens();
    },
    [onAction, loadCitizens]
  );

  const filtered = citizens
    .filter((c) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        if (![`${c.firstName} ${c.lastName}`, RACIAL[ancestry(c)].name, ...c.traits.map(t => TRAITS[t.id].name)].some(v => tr(v).toLowerCase().includes(q))) return false;
      }
      if (locationFilter === "unassigned" && c.buildingId !== null) return false;
      if (locationFilter && locationFilter !== "unassigned" && c.buildingId !== locationFilter) return false;
      return matchesFilter(c, activeTab);
    })
    .sort((a, b) => {
      if (sortOrder.startsWith("surname")) {
        const direction = sortOrder === "surname-desc" ? -1 : 1;
        return direction * (a.lastName.localeCompare(b.lastName, "en", { sensitivity: "base" }) || a.firstName.localeCompare(b.firstName, "en", { sensitivity: "base" })) || a.id - b.id;
      }
      if (a.role === "notable" && b.role !== "notable") return -1;
      if (a.role !== "notable" && b.role === "notable") return 1;
      return 0;
    });

  const assignableBuildings = getAssignableBuildings(buildings);
  const spriteOwners = new Map(citizens.filter(c => c.walkingSprite).map(c => [c.walkingSprite!, c]));

  // Buildings that currently have at least one citizen assigned (for location filter)
  const occupiedBuildingIds = new Set(citizens.map((c) => c.buildingId).filter(Boolean) as string[]);
  const occupiedBuildings = buildings
    .filter((b) => occupiedBuildingIds.has(b.id))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-4">
      {/* Stats bar */}
      {stats && (
        <div className="flex flex-wrap gap-2">
          <StatPill label={tr("Living")}     value={stats.total}      accent="text-stone-200" />
          <StatPill label={tr("Healthy")}    value={stats.healthy}    accent="text-green-400" />
          <StatPill label={tr("Exhausted")}    value={stats.exhausted}    accent="text-amber-400" />
          <StatPill label={tr("Injured")}    value={stats.injured}    accent="text-red-400" />
          <StatPill label={tr("Deceased")}   value={stats.deceased}   accent="text-stone-500" />
          <StatPill label={tr("Working")}  value={stats.working}  accent="text-amber-400" />
          <StatPill label={tr("Free")}     value={stats.free}     accent="text-sky-400" />
          <StatPill label={tr("Children")} value={stats.children} />
          <StatPill label={tr("Elders")}     value={stats.elders} />
          <StatPill label={tr("Notable")}    value={stats.notables}   accent="text-purple-400" />
        </div>
      )}

      {/* Add Citizen toggle */}
      <div>
        <button
          onClick={() => setAddOpen((o) => !o)}
          className="rounded-lg border border-stone-700 px-4 py-1.5 text-xs font-semibold text-stone-400 transition hover:border-amber-600/60 hover:text-amber-400"
        >
          {addOpen ? tr("− Hide Form") : tr("+ Add Citizen")}
        </button>
      </div>
      {addOpen && <AddCitizenForm citizens={citizens} onAdded={() => { loadCitizens(); setAddOpen(false); }} />}

      {/* Search + location filter + tabs */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2 items-center">
          <input
            type="text"
            placeholder={tr("Search by name or trait…")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-lg border border-stone-700/60 bg-stone-800/60 px-3 py-2 text-sm text-stone-100 placeholder-stone-600 focus:border-amber-600/60 focus:outline-none w-56"
          />
          <select aria-label={tr("Sort citizens")} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)}
            className="rounded-lg border border-stone-700/60 bg-stone-800/60 px-3 py-2 text-sm text-stone-100 focus:border-amber-600/60 focus:outline-none">
            <option value="notable">{tr("Notables first")}</option>
            <option value="surname-asc">{tr("Surname: A–Z")}</option>
            <option value="surname-desc">{tr("Surname: Z–A")}</option>
          </select>
          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="rounded-lg border border-stone-700/60 bg-stone-800/60 px-3 py-2 text-sm text-stone-100 focus:border-amber-600/60 focus:outline-none"
          >
            <option value="">{tr("All locations")}</option>
            <option value="unassigned">{tr("Unassigned")}</option>
            {occupiedBuildings.map((b) => (
              <option key={b.id} value={b.id}>{tr(b.name)}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-1">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              aria-pressed={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                activeTab === tab.id
                  ? "bg-amber-700 text-amber-100"
                  : "border border-stone-700 text-stone-400 hover:border-stone-500 hover:text-stone-200"
              }`}
            >
              {tr(tab.label)}
            </button>
          ))}
        </div>
      </div>

      {loading && <p className="py-8 text-center text-sm text-stone-500 italic">{tr("Loading citizens…")}</p>}
      {!loading && filtered.length === 0 && (
        <p className="py-8 text-center text-sm text-stone-500 italic">{tr("No citizens match the current filter.")}</p>
      )}

      {!loading && filtered.length > 0 && (
        <div className="space-y-2">
          {filtered.map((citizen) => (
            <CitizenRowCard
              key={citizen.id}
              citizen={citizen}
              walkerNames={walkerNames}
              spriteOwners={spriteOwners}
              assignableBuildings={assignableBuildings}
              allBuildings={buildings}
              onAction={handleAction}
              onRefresh={loadCitizens}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Citizen row ────────────────────────────────────────────────────

function CitizenRowCard({
  citizen,
  spriteOwners,
  walkerNames,
  assignableBuildings,
  allBuildings,
  onAction,
  onRefresh,
}: {
  citizen: CitizenRow;
  walkerNames: string[];
  spriteOwners: Map<string, CitizenRow>;
  assignableBuildings: BuildingWithNpcs[];
  allBuildings: BuildingWithNpcs[];
  onAction: (url: string, body: object) => Promise<void>;
  onRefresh: () => Promise<void>;
}) {
  const tr = useTranslation();
  const [assignTarget, setAssignTarget] = useState<string>("");
  const [editing, setEditing] = useState(false);
  const [editingExperience, setEditingExperience] = useState(false);
  const [editingTraits, setEditingTraits] = useState(false);
  const [editingMemories, setEditingMemories] = useState(false);
  const [editingFamily, setEditingFamily] = useState(false);
  const currentFields = () => ({
    firstName:   citizen.firstName,
    lastName:    citizen.lastName,
    race:        citizen.race,
    gender:      citizen.gender,
    age:         String(citizen.age),
    notes:       citizen.notes ?? "",
    npcRole:     citizen.npcRole ?? "",
    description: citizen.description ?? "",
    descriptionPl: citizen.descriptionPl ?? "",
    portrait:    citizen.portrait ?? "",
    walkingSprite: citizen.walkingSprite ?? "",
  });
  const [editForm, setEditForm] = useState(currentFields);

  function toggleEdit() {
    if (!editing) setEditForm(currentFields());
    setEditing(!editing);
  }

  const [busy, setBusy] = useState(false);
  const [pendingAction, setPendingAction] = useState<"decease" | "banish" | "delete" | null>(null);
  const [portraitErr, setPortraitErr] = useState(false);
  const [advMenuOpen, setAdvMenuOpen] = useState(false);
  const portraitUrl = usePortraitUrl(citizen.portrait);

  const isDead = citizen.status === "dead";
  const typeLabel =
    citizen.role === "notable" && citizen.npcRole ? citizen.npcRole : citizenTypeLabel(citizen);
  const canWorkNow = canWork(citizen);
  const isNotable = citizen.role === "notable";
  const url = `/api/admin/citizens/${citizen.id}`;

  async function act(body: object) {
    setBusy(true);
    try { await onAction(url, body); }
    finally { setBusy(false); }
  }

  async function handleAssign() {
    if (!assignTarget) return;
    await act({ action: "assign", buildingId: assignTarget });
    setAssignTarget("");
  }

  async function handleConfirmPending() {
    if (!pendingAction) return;
    if (pendingAction === "delete") {
      setBusy(true);
      try {
        const res = await fetch(url, { method: "DELETE" });
        if (res.ok) await onRefresh();
      } finally {
        setBusy(false);
      }
    } else {
      await act({ action: pendingAction });
    }
    setPendingAction(null);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    await act({
      action:    "edit",
      firstName: editForm.firstName,
      lastName:  editForm.lastName,
      race:      editForm.race,
      gender:    editForm.gender,
      age:       parseInt(editForm.age) || citizen.age,
      notes:     editForm.notes || null,
      ...(isNotable ? {
        npcRole:     editForm.npcRole     || null,
        ...(tr.language === "pl" ? { descriptionPl: editForm.descriptionPl || null } : { description: editForm.description || null }),
        portrait:    editForm.portrait    || null,
        walkingSprite: editForm.walkingSprite || null,
      } : {}),
    });
    setEditing(false);
  }

  const availableBuildings = assignableBuildings.filter((b) => {
    if (b.id === citizen.buildingId) return false;
    const { current, max } = getWorkerSlots(b);
    return current < max;
  });

  const availableNotableBuildings = allBuildings.filter(
    (b) => b.id !== PALISADE_PROJECT && b.id !== "palisade" && b.level !== "ruined" && b.id !== citizen.buildingId
  );

  // Builders are pinned to the guild while any building is under construction.
  const recovery = recoveryPercent(allBuildings.find(b => b.id === "temple")?.level, citizen);
  const constructionName = allBuildings.find((b) => b.upgradeEndDate)?.name ?? null;
  const builderLocked = citizen.buildingId === "builders_guild" && !!constructionName;
  const lockReason = builderLocked
    ? `Locked while ${constructionName} is under construction`
    : undefined;

  const fieldCls = "rounded border border-stone-700/60 bg-stone-800/80 px-2 py-1 text-xs text-stone-100 focus:border-amber-600/60 focus:outline-none";

  function AdvMenuItem({
    label, onClick, color, disabled, title,
  }: { label: string; onClick: () => void; color?: string; disabled?: boolean; title?: string }) {
    return (
      <button
        type="button"
        disabled={disabled}
        title={tr(title)}
        onClick={() => { setAdvMenuOpen(false); onClick(); }}
        className={`w-full text-left px-3 py-1.5 text-xs transition hover:bg-stone-800 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent ${color ?? "text-stone-300"}`}
      >
        {tr(label)}
      </button>
    );
  }

  return (
    <div className={`rounded-xl border px-4 py-3 ${busy ? "opacity-60 pointer-events-none" : ""} ${isDead ? "border-stone-800/40 bg-stone-900/20 opacity-60" : "border-stone-700/50 bg-stone-900/50"}`}>
      <div
        className="grid items-start gap-x-3 gap-y-1.5"
        style={{ gridTemplateColumns: "minmax(200px, 260px) 140px 100px 90px 150px 1fr" }}
      >
        {/* Name with portrait / initials */}
        <div className="min-w-0 flex items-start gap-2">
          <div className="shrink-0 mt-0.5">
            {isNotable && portraitUrl && !portraitErr ? (
              <img
                src={portraitUrl}
                alt={`${citizen.firstName} ${citizen.lastName}`}
                onError={() => setPortraitErr(true)}
                className="size-8 rounded-full object-cover border border-purple-800/50"
              />
            ) : (
              <div className={`size-8 rounded-full flex items-center justify-center text-[9px] font-bold ${
                isNotable
                  ? "border border-purple-800/50 bg-purple-950/40 text-purple-400"
                  : citizen.role === "homemaker"
                  ? "border border-rose-900/40 bg-rose-950/30 text-rose-500/70"
                  : "border border-stone-700/50 bg-stone-800/40 text-stone-400"
              }`}>
                {citizen.firstName[0]}{citizen.lastName[0]}
              </div>
            )}
          </div>
          <div className="min-w-0">
            <p
              className={`font-bold text-sm leading-tight truncate ${isDead ? "text-stone-500 line-through" : "text-stone-200"}`}
              title={`${citizen.firstName} ${citizen.lastName}`}
            >
              {citizen.firstName} {citizen.lastName}
            </p>
            {citizen.spouseName && (
              <p className="text-[11px] text-stone-600 mt-0.5 truncate">{tr("Spouse:")} {citizen.spouseName}</p>
            )}
          </div>
        </div>

        {/* Info */}
        <div>
          <p className="text-xs text-stone-400 capitalize">{tr.race(citizen.race)}</p>
          <p className="text-xs text-stone-500 capitalize">{tr(citizen.gender)}, {tr.age(citizen.age)}</p>
        </div>

        {/* Type badge */}
        <div className="flex flex-wrap items-center gap-1">
          <span className={`inline-block rounded px-2 py-0.5 text-xs font-semibold ${
            citizen.role === "notable"
              ? "bg-purple-900/50 text-purple-300"
              : citizenTypeLabel(citizen) === "Child"
              ? "bg-sky-950/60 text-sky-400"
              : citizenTypeLabel(citizen) === "Elder"
              ? "bg-stone-800/60 text-stone-500"
              : "bg-stone-800/60 text-stone-300"
          }`}>
            {tr.individual(typeLabel, citizen.gender)}
          </span>
          {citizen.draft === 1 && (
            <span
              className="inline-block rounded border border-dashed border-stone-500 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-stone-400"
              title={tr("Hidden from players until published")}
            >
              {tr("Draft")}
            </span>
          )}
        </div>

        {/* Status badge */}
        <div>
          <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${
            isDead
              ? "bg-stone-800/60 text-stone-600"
              : citizen.away
              ? "bg-sky-950/60 text-sky-400"
              : citizen.status === "exhausted"
              ? "bg-amber-950/60 text-amber-400"
              : citizen.status === "healthy"
              ? "bg-green-950/60 text-green-400"
              : "bg-red-950/60 text-red-400"
          }`}>
            {isDead ? tr.individual("Deceased", citizen.gender) : citizen.away ? tr.individual("Away", citizen.gender) : citizen.status === "healthy" ? tr.individual("Healthy", citizen.gender) : citizen.status === "exhausted" ? tr.individual("Exhausted", citizen.gender) : tr.individual("Injured", citizen.gender)}
          </span>
          {!!citizen.away && citizen.status === "exhausted" && (
            <span className="inline-block rounded-full bg-amber-950/60 px-2 py-0.5 text-xs font-semibold text-amber-400">{tr.individual("Exhausted", citizen.gender)}</span>
          )}
        </div>

        {/* Assignment */}
        <div className="min-w-0">
          {citizen.buildingId
            ? <p className="text-xs text-amber-400/80 font-medium truncate">{tr(citizen.buildingName ?? citizen.buildingId)}</p>
            : <p className="text-xs text-stone-600 italic">—</p>
          }
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {!isDead && (
            <>
              {/* Assign — workers (unassigned) */}
              {canWorkNow && !citizen.buildingId && (
                <div className="flex items-center gap-1">
                  <select
                    value={assignTarget}
                    onChange={(e) => setAssignTarget(e.target.value)}
                    className="rounded border border-stone-700/60 bg-stone-800/80 px-1.5 py-1 text-xs text-stone-200 focus:border-amber-600/60 focus:outline-none"
                  >
                    <option value="">{tr("Assign to…")}</option>
                    {availableBuildings.map((b) => {
                      const { current, max } = getWorkerSlots(b);
                      return <option key={b.id} value={b.id}>{tr(b.name)} [{current}/{max}]</option>;
                    })}
                  </select>
                  <button
                    onClick={handleAssign}
                    disabled={!assignTarget}
                    className="rounded bg-amber-700 px-2 py-1 text-xs font-semibold text-amber-100 transition hover:bg-amber-600 disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    {tr("Assign")}
                  </button>
                </div>
              )}

              {/* Assign — notables (unassigned) */}
              {isNotable && !citizen.buildingId && (
                <div className="flex items-center gap-1">
                  <select
                    value={assignTarget}
                    onChange={(e) => setAssignTarget(e.target.value)}
                    className="rounded border border-stone-700/60 bg-stone-800/80 px-1.5 py-1 text-xs text-stone-200 focus:border-amber-600/60 focus:outline-none"
                  >
                    <option value="">{tr("Assign to…")}</option>
                    {availableNotableBuildings.map((b) => (
                      <option key={b.id} value={b.id}>{tr(b.name)}</option>
                    ))}
                  </select>
                  <button
                    onClick={handleAssign}
                    disabled={!assignTarget}
                    className="rounded bg-amber-700 px-2 py-1 text-xs font-semibold text-amber-100 transition hover:bg-amber-600 disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    {tr("Assign")}
                  </button>
                </div>
              )}

              {/* Unassign */}
              {(canWorkNow || isNotable) && citizen.buildingId && (
                <button
                  onClick={() => act({ action: "unassign" })}
                  disabled={builderLocked}
                  title={tr(lockReason)}
                  className="rounded border border-stone-700 px-2 py-1 text-xs text-stone-400 transition hover:border-stone-500 hover:text-stone-200 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {tr("Unassign")}
                </button>
              )}

              {/* Mark Injured / Mark Healthy */}
              {(citizen.status === "healthy" || citizen.status === "exhausted") && (
                <button
                  onClick={() => act({ action: "set_status", status: "injured" })}
                  className="rounded border border-red-900/50 px-2 py-1 text-xs text-red-500 transition hover:border-red-700 hover:text-red-300"
                >
                  {tr("Mark Injured")}
                </button>
              )}
              {(citizen.status === "injured" || citizen.status === "exhausted") && (
                <button
                  onClick={() => act({ action: "set_status", status: "healthy" })}
                  className="rounded border border-green-900/50 px-2 py-1 text-xs text-green-500 transition hover:border-green-700 hover:text-green-300"
                >
                  {tr("Mark Healthy")}
                </button>
              )}

              {/* Edit */}
              <button
                onClick={toggleEdit}
                className="rounded border border-stone-700 px-2 py-1 text-xs text-stone-400 transition hover:border-amber-600/60 hover:text-amber-400"
              >
                {editing ? tr("Cancel") : tr("Edit")}
              </button>

              {/* Advanced menu */}
              <div className="relative">
                <button
                  onClick={() => setAdvMenuOpen((o) => !o)}
                  className="rounded border border-stone-700 px-2 py-1 text-xs text-stone-500 transition hover:border-stone-500 hover:text-stone-300"
                  title={tr("More actions")}
                >
                  ···
                </button>
                {advMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setAdvMenuOpen(false)} />
                    <div className="absolute right-0 top-full mt-1 z-20 w-48 rounded-xl border border-stone-700/60 bg-stone-900 shadow-xl overflow-hidden py-1">
                      {citizen.status === "healthy" && (
                        <AdvMenuItem
                          label={tr("Mark Exhausted")}
                          onClick={() => act({ action: "set_status", status: "exhausted" })}
                          color="text-amber-400"
                        />
                      )}
                      <AdvMenuItem
                        label={citizen.draft ? tr("Publish") : tr("Move to Drafts")}
                        onClick={() => act({ action: "set_draft", draft: !citizen.draft })}
                        color={citizen.draft ? "text-emerald-400" : "text-stone-300"}
                      />
                      <div className="my-1 border-t border-stone-800" />
                      <AdvMenuItem
                        label={isNotable ? tr("Demote Notable") : tr("Make Notable")}
                        onClick={() => act({ action: "set_notable" })}
                        color={isNotable ? "text-purple-400" : "text-stone-300"}
                      />
                      <AdvMenuItem
                        label={citizen.concealed ? tr("Reveal (Concealed)") : tr("Conceal")}
                        onClick={() => act({ action: "toggle_concealed" })}
                        color={citizen.concealed ? "text-amber-400" : "text-stone-300"}
                      />
                      <AdvMenuItem
                        label={citizen.away ? tr("Mark Present") : tr("Mark Away")}
                        onClick={() => act({ action: "toggle_away" })}
                        color={citizen.away ? "text-sky-400" : "text-stone-300"}
                        disabled={builderLocked && !citizen.away}
                        title={builderLocked && !citizen.away ? tr(lockReason) : undefined}
                      />
                      {citizen.status === "injured" && (
                        <AdvMenuItem
                          label={recovery ? tr.format("Treat at Temple · {0}% recovery", recovery) : tr("Temple in ruins")}
                          disabled={!recovery}
                          title={recovery ? tr.format("{0}% chance of death", 100 - recovery) : undefined}
                          onClick={() => act({ action: "treat" })}
                          color="text-amber-400"
                        />
                      )}
                      <div className="my-1 border-t border-stone-800" />
                      <AdvMenuItem
                        label={tr("Decease")}
                        onClick={() => setPendingAction("decease")}
                        color="text-stone-400"
                      />
                      {!isNotable && (
                        <AdvMenuItem
                          label={tr("Banish")}
                          onClick={() => setPendingAction("banish")}
                          color="text-red-400"
                        />
                      )}
                      <div className="my-1 border-t border-stone-800" />
                      <AdvMenuItem
                        label={tr("Delete Permanently")}
                        onClick={() => setPendingAction("delete")}
                        color="text-red-500 font-semibold"
                      />
                    </div>
                  </>
                )}
              </div>
            </>
          )}

          {/* Dead citizen */}
          {isDead && (
            <>
              <button
                onClick={toggleEdit}
                className="rounded border border-stone-800 px-2 py-1 text-xs text-stone-600 transition hover:border-stone-600 hover:text-stone-400"
              >
                {editing ? tr("Cancel") : tr("Edit")}
              </button>
              <div className="relative">
                <button
                  onClick={() => setAdvMenuOpen((o) => !o)}
                  className="rounded border border-stone-800 px-2 py-1 text-xs text-stone-600 transition hover:border-stone-600 hover:text-stone-400"
                  title={tr("More actions")}
                >
                  ···
                </button>
                {advMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setAdvMenuOpen(false)} />
                    <div className="absolute right-0 top-full mt-1 z-20 w-48 rounded-xl border border-stone-700/60 bg-stone-900 shadow-xl overflow-hidden py-1">
                      <AdvMenuItem
                        label={tr("Delete Permanently")}
                        onClick={() => setPendingAction("delete")}
                        color="text-red-500 font-semibold"
                      />
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="mt-3 border-t border-stone-800 pt-2">
        {!isNotable && <button type="button" className="mr-4 text-xs text-amber-500 hover:text-amber-300" onClick={() => setEditingExperience((prev) => !prev)}>{editingExperience ? tr("Hide experience") : tr("Trades & experience")}</button>}
        <button type="button" className="text-xs text-amber-500 hover:text-amber-300" onClick={() => setEditingFamily((previous) => !previous)}>{editingFamily ? tr("Hide relationships") : tr("Family relationships")}</button>
        <button type="button" className="ml-4 text-xs text-amber-500 hover:text-amber-300" onClick={() => setEditingMemories(!editingMemories)}>{editingMemories ? tr("Hide memories") : tr("Memories")}</button>
        <button type="button" className="ml-4 text-xs text-amber-500 hover:text-amber-300" onClick={() => setEditingTraits(!editingTraits)}>{editingTraits ? tr("Hide traits") : tr.format("Traits ({0}/3)", citizen.traits.length)}</button>
        {editingTraits && <CitizenTraitsEditor citizen={citizen} onSaved={onRefresh} onClose={() => setEditingTraits(false)} />}
        {editingMemories && <CitizenMemoriesEditor citizenId={citizen.id} />}
        {editingFamily && <CitizenRelationshipsEditor citizenId={citizen.id} onSaved={onRefresh} onCancel={() => setEditingFamily(false)} />}
        {!isNotable && editingExperience && <CitizenExperienceEditor citizen={citizen} onSaved={onRefresh} onCancel={() => setEditingExperience(false)} />}
      </div>
      {/* Inline confirmation */}
      {pendingAction && (
        <div className="mt-3 flex items-center gap-3 rounded-lg border border-red-900/50 bg-red-950/20 px-4 py-2.5">
          <p className="flex-1 text-xs text-red-300">
            {pendingAction === "decease" && tr.format("Mark {0} {1} as deceased?", citizen.firstName, citizen.lastName)}
            {pendingAction === "banish" && tr.format("Banish {0} {1} from Leilon? This cannot be undone.", citizen.firstName, citizen.lastName)}
            {pendingAction === "delete" && tr.format("Permanently delete {0} {1} from the game? This cannot be undone.", citizen.firstName, citizen.lastName)}
          </p>
          <button
            onClick={handleConfirmPending}
            className="rounded bg-red-700 px-3 py-1 text-xs font-semibold text-red-100 transition hover:bg-red-600"
          >
            {tr("Confirm")}
          </button>
          <button
            onClick={() => setPendingAction(null)}
            className="rounded border border-stone-700 px-3 py-1 text-xs text-stone-400 transition hover:text-stone-200"
          >
            {tr("Cancel")}
          </button>
        </div>
      )}

      {/* Inline edit form */}
      {editing && (
        <form onSubmit={handleSaveEdit} className="mt-3 space-y-2 border-t border-stone-800/60 pt-3">
          <div className="flex flex-wrap gap-2">
            <input className={`${fieldCls} w-28`} placeholder={tr("First name")} value={editForm.firstName}
              onChange={(e) => setEditForm((f) => ({ ...f, firstName: e.target.value }))} />
            <input className={`${fieldCls} w-28`} placeholder={tr("Last name")} value={editForm.lastName}
              onChange={(e) => setEditForm((f) => ({ ...f, lastName: e.target.value }))} />
            <select aria-label={tr("Race")} className={fieldCls} value={editForm.race}
              onChange={(e) => setEditForm((f) => ({ ...f, race: e.target.value }))}>
              {!RACES.some(r => r === citizen.race) && <option value={citizen.race}>{tr.race(citizen.race)}</option>}
              {RACES.map((r) => <option key={r} value={r}>{tr(r)}</option>)}
            </select>
            <select className={fieldCls} value={editForm.gender}
              onChange={(e) => setEditForm((f) => ({ ...f, gender: e.target.value }))}>
              <option value="male">{tr("Male")}</option>
              <option value="female">{tr("Female")}</option>
            </select>
            <input className={`${fieldCls} w-16`} type="number" min={0} max={500}
              placeholder={tr("Age")} value={editForm.age}
              onChange={(e) => setEditForm((f) => ({ ...f, age: e.target.value }))} />
            <input className={`${fieldCls} flex-1 min-w-[120px]`} placeholder={tr("Notes (optional)")}
              value={editForm.notes}
              onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))} />
          </div>
          {isNotable && (
            <div className="flex flex-wrap gap-2 border-t border-purple-900/30 pt-2">
              <input className={`${fieldCls} w-40`} placeholder={tr("Title / role (e.g. Innkeeper)")}
                value={editForm.npcRole}
                onChange={(e) => setEditForm((f) => ({ ...f, npcRole: e.target.value }))} />
              <PortraitField
                value={editForm.portrait}
                onChange={(v) => setEditForm((f) => ({ ...f, portrait: v }))}
                fieldCls={fieldCls}
              />
              <label className="flex flex-wrap items-center gap-2 text-xs text-stone-300">
                {tr("Walking sprite")}
                <select className={fieldCls} value={editForm.walkingSprite}
                  onChange={e => setEditForm(f => ({ ...f, walkingSprite: e.target.value }))}>
                  <option value="">{tr("None")}</option>
                  {walkerNames.map(name => {
                    const owner = spriteOwners.get(name);
                    const taken = owner && owner.id !== citizen.id;
                    return <option key={name} value={name} disabled={taken}>
                      {tr(name)}{".png"}{taken ? ` · ${owner.firstName} ${owner.lastName}` : ""}
                    </option>;
                  })}
                </select>
                {editForm.walkingSprite && <span aria-hidden="true" className="h-14 w-8 rounded bg-stone-800"
                  style={{ backgroundImage: `url(/sprites/walking/${editForm.walkingSprite}.png)`,
                    backgroundSize: "256px 144px", backgroundPosition: "0 -43px", backgroundRepeat: "no-repeat" }} />}
                {citizen.away === 1 && <span className="text-stone-400">{tr("Hidden while away")}</span>}
              </label>
              <label className="block text-xs text-stone-400">
                {tr.language === "pl" ? "Opis postaci · Polski" : "Character description · English"}
              <textarea
                className={`${fieldCls} mt-1 w-full resize-none`}
                placeholder={tr("Description (flavour text)")}
                rows={2}
                value={tr.language === "pl" ? editForm.descriptionPl : editForm.description}
                onChange={(e) => setEditForm((f) => ({ ...f, [tr.language === "pl" ? "descriptionPl" : "description"]: e.target.value }))}
              />
              </label>
            </div>
          )}
          <button type="submit" className="rounded bg-amber-700 px-3 py-1 text-xs font-semibold text-amber-100 transition hover:bg-amber-600">
            {tr("Save")}
          </button>
        </form>
      )}

      {/* Notes (read-only) */}
      {!editing && citizen.notes && (
        <p className="mt-2 text-[11px] text-stone-600 italic border-t border-stone-800/60 pt-1.5">
          {citizen.notes}
        </p>
      )}
    </div>
  );
}

// ── Portrait field with inline upload ──────────────────────────────

function PortraitField({
  value,
  onChange,
  fieldCls,
}: {
  value: string;
  onChange: (v: string) => void;
  fieldCls: string;
}) {
  const tr = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewErr, setPreviewErr] = useState(false);
  const previewUrl = usePortraitUrl(value || null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (value.trim()) fd.append("filename", value.trim());
      const res = await fetch("/api/admin/portraits", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Upload failed.");
        return;
      }
      onChange(data.filename);
      setPreviewErr(false);
    } catch {
      setError("Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      {previewUrl && !previewErr ? (
        <img
          src={previewUrl}
          alt=""
          onError={() => setPreviewErr(true)}
          className="size-7 rounded-full object-cover border border-purple-800/50"
        />
      ) : (
        <div className="size-7 rounded-full border border-stone-700/60 bg-stone-800/60" />
      )}
      <input
        className={`${fieldCls} w-44`}
        placeholder={tr("Portrait filename (e.g. elara.png)")}
        value={value}
        onChange={(e) => { onChange(e.target.value); setPreviewErr(false); }}
      />
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
        className="hidden"
        onChange={handleFile}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="rounded border border-stone-700 px-2 py-1 text-xs text-stone-300 transition hover:border-amber-600/60 hover:text-amber-400 disabled:opacity-40"
      >
        {busy ? tr("Uploading…") : tr("Upload")}
      </button>
      {error && <span className="text-[11px] text-red-400">{tr(error)}</span>}
    </div>
  );
}
