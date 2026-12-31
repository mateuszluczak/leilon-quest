"use client";
import CitizenBatch from "./CitizenBatch";
import Editor from "./Editor";
import { useTranslation } from "@/lib/i18n";
import { PALISADE_PROJECT } from "@/lib/gates";

import { useCallback, useEffect, useRef, useState } from "react";
import CitizenTraitsEditor from "./CitizenTraitsEditor";
import { ancestry, RACIAL, RACES, TRAITS, recoveryPercent } from "@/lib/traits";
import type { Citizen } from "@/lib/schema";
import CitizenMemoriesEditor from "./CitizenMemoriesEditor";
import CitizenRelationshipsEditor from "./CitizenRelationshipsEditor";
import CitizenExperienceEditor from "./CitizenExperienceEditor";
import { citizenRoleLabel, type Experience } from "@/lib/trades";
import { usePortraitUrl, useCityUpdate } from "@/lib/sseClient";
import { Dices } from "lucide-react";
import { type Race, type Gender, canWork, citizenTypeLabel, rollRace, rollGender, rollAge, rollRole, pickFirstName, pickLastName } from "@/lib/names";
import { workplaceBlueprint, type Level } from "@/lib/game-data";
import type { BuildingWithNpcs } from "@/lib/types";

// ── Types ──────────────────────────────────────────────────────────

interface CitizenRow extends Experience, Pick<Citizen, "traits" | "racialOverride" | "walkingSprite" | "offDuty"> {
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

type FilterTab = "drafts" | "all" | "living" | "can_work" | "working" | "idle" | "exhausted" | "injured" | "notable" | "away" | "other" | "deceased";

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: "all",      label: "All" },
  { id: "drafts", label: "Drafts" },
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
    case "drafts":   return !!citizen.draft;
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
    const bp = workplaceBlueprint(b.id);
    if (!bp) return false;
    return bp[b.level as Level].workersMax > 0;
  });
}

function getWorkerSlots(building: BuildingWithNpcs): { current: number; max: number } {
  const bp = workplaceBlueprint(building.id);
  if (!bp) return { current: 0, max: 0 };
  return { current: building.workers + (building.reservedSlots ?? 0), max: bp[building.level as Level].workersMax };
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
  const [batchOpen, setBatchOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [selectedId, select] = useState<number>();
  const [section,setSection]=useState("overview");
  const selected = citizens.find(c=>c.id===selectedId);
  const pl = tr.language==="pl";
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
      await loadCitizens(false);
    },
    [onAction, loadCitizens]
  );

  const filtered = citizens
    .filter((c) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        if (![`${c.firstName} ${c.lastName}`, c.buildingName??"",citizenRoleLabel(c),tr.individual(citizenRoleLabel(c),c.gender),tr.race(c.race),RACIAL[ancestry(c)].name, ...c.traits.map(t => TRAITS[t.id].name)].some(v => tr(v).toLowerCase().includes(q))) return false;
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
    <div data-manager>
      <div data-toolbar>
          <button onClick={()=>setAddOpen(true)}>{tr("+ Add Citizen")}</button>
          <button disabled={loading} onClick={() => setBatchOpen(true)}>{pl ? "+ Dodaj grupę" : "+ Add group"}</button>
          <button aria-pressed={activeTab==="drafts"} onClick={()=>{
            setActiveTab(activeTab==="drafts"?"all":"drafts");
            setSearch("");
            setLocationFilter("");
          }}>{pl?"Szkice":"Drafts"} · {citizens.filter(c=>c.draft).length}</button>
          <input
            type="text"
            placeholder={tr("Name, location, role or trait…")}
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
            aria-label={tr("All locations")} value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="rounded-lg border border-stone-700/60 bg-stone-800/60 px-3 py-2 text-sm text-stone-100 focus:border-amber-600/60 focus:outline-none"
          >
            <option value="">{tr("All locations")}</option>
            <option value="unassigned">{tr("Unassigned")}</option>
            {occupiedBuildings.map((b) => (
              <option key={b.id} value={b.id}>{tr(b.name)}</option>
            ))}
          </select>
          <select aria-label={tr("Status")} value={activeTab} onChange={e=>setActiveTab(e.target.value as FilterTab)}>
            {FILTER_TABS.map(t=><option key={t.id} value={t.id}>{tr(t.label)} ({citizens.filter(c=>matchesFilter(c,t.id)).length})</option>)}
          </select>
      </div>
      {stats && <p className="text-xs text-stone-400">{pl?"Wyniki":"Results"}: {filtered.length} · {tr("Living")} {stats.total} · {tr("Working")} {stats.working} · {tr("Free")} {stats.free} · {tr("Injured")} {stats.injured}</p>}
      {batchOpen && <CitizenBatch citizens={citizens} close={() => setBatchOpen(false)}
        saved={() => { setBatchOpen(false); void loadCitizens(false); }} />}
      {addOpen && <Editor title={tr("+ Add Citizen")} close={()=>setAddOpen(false)}>
        <AddCitizenForm citizens={citizens} onAdded={()=>{loadCitizens();setAddOpen(false);}}/>
      </Editor>}
      <div data-workspace>
      <div data-list>
      {loading && <p className="py-8 text-center text-sm text-stone-500 italic">{tr("Loading citizens…")}</p>}
      {!loading && filtered.length === 0 && (
        <p className="py-8 text-center text-sm text-stone-500 italic">{tr("No citizens match the current filter.")}</p>
      )}

      {!loading && filtered.length > 0 && (
        <div data-directory>
          <div><span>{pl?"Mieszkaniec":"Citizen"}</span><span>{tr("Role")}</span><span>{tr("Status")}</span><span>{tr("Location")}</span></div>
          {filtered.map(c=><article key={c.id} data-current={selectedId===c.id} data-draft={!!c.draft}>
            <button data-record onClick={()=>{
              if (!selected || (section==="experience" && c.role==="notable")) setSection("overview");
              select(c.id);
            }}>
            <strong>{c.firstName} {c.lastName} {!!c.draft && <span className="inline-block rounded border border-amber-700 bg-amber-950 px-1.5 py-0.5 text-xs text-amber-200">{tr("Draft")}</span>}<small>{tr.race(c.race)} · {tr.age(c.age)}{c.spouseName && " · "+c.spouseName}</small></strong>
            <span>{tr.individual(citizenRoleLabel(c),c.gender)}</span>
            <span className={c.status==="healthy" && !c.away ? "text-emerald-300":"text-amber-300"}>
              {tr.individual(c.status==="dead"?"Deceased":c.away?"Away":c.status==="healthy"?"Healthy":c.status==="exhausted"?"Exhausted":"Injured",c.gender)}
              {!!c.offDuty && <small>{tr("Off duty · 1 day")}</small>}
            </span>
            <span>{c.buildingId ? tr(c.buildingName??c.buildingId) : "—"}</span>
            </button>
            <div data-shortcuts>
              <button onClick={()=>{setSection("overview");select(c.id)}}>{pl?"Stan i praca":"Status & work"}</button>
              <button onClick={()=>{setSection("edit");select(c.id)}}>{tr("Edit")}</button>
            </div>
          </article>)}
        </div>
      )}
      </div>
      {selected && <Editor dock key={selected.id} title={selected.firstName+" "+selected.lastName+(selected.draft?" · "+tr("Draft"):"")} close={()=>select(undefined)}>
        <CitizenRowCard key={section} section={section} setSection={setSection} citizen={selected} walkerNames={walkerNames} spriteOwners={spriteOwners}
          assignableBuildings={assignableBuildings} allBuildings={buildings} onAction={handleAction} onRefresh={()=>loadCitizens(false)} />
      </Editor>}

      </div>
    </div>
  );
}

// ── Citizen row ────────────────────────────────────────────────────

function CitizenRowCard({
  section, setSection,
  citizen,
  spriteOwners,
  walkerNames,
  assignableBuildings,
  allBuildings,
  onAction,
  onRefresh,
}: {
  section: string;
  setSection: (id:string)=>void;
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

  const editing = section==="edit";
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

  const [busy, setBusy] = useState(false);
  const [pendingAction, setPendingAction] = useState<"decease" | "banish" | "delete" | "set_notable" | "treat" | "injure" | null>(null);
  const [portraitErr, setPortraitErr] = useState(false);
  const pl=tr.language==="pl";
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
      await act(pendingAction==="injure" ? { action:"set_status", status:"injured" } : { action: pendingAction });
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
      age:       Number(editForm.age),
      notes:     editForm.notes || null,
      ...(isNotable ? {
        npcRole:     editForm.npcRole     || null,
        ...(tr.language === "pl" ? { descriptionPl: editForm.descriptionPl || null } : { description: editForm.description || null }),
        portrait:    editForm.portrait    || null,
        walkingSprite: editForm.walkingSprite || null,
      } : {}),
    });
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


  const fieldCls = "rounded border border-stone-700/60 bg-stone-800/80 px-2 py-1 text-xs text-stone-100 focus:border-amber-600/60 focus:outline-none";

  return (
    <div data-inspector aria-busy={busy}>
      <nav>
        {Object.entries({overview:tr.language==="pl"?"Stan i praca":"Status & work",edit:tr("Edit"),family:pl?"Rodzina":"Family",memories:tr("Memories"),traits:tr.format("Traits ({0}/3)",citizen.traits.length),...(!isNotable?{experience:pl?"Zawody":"Trades"}:{})}).map(([id,label])=>
          <button key={id} type="button" aria-pressed={section===id} onClick={()=>{
            setPendingAction(null);setSection(id);
          }}>{label}</button>)}
      </nav>
      {section==="overview" && <>
      <div className="flex items-center gap-3 pb-3 text-sm text-stone-300">
        {isNotable && portraitUrl && !portraitErr && <img src={portraitUrl} alt="" onError={()=>setPortraitErr(true)} className="size-10 rounded-full object-cover" />}
        <div><strong>{tr.individual(typeLabel,citizen.gender)}</strong> · {tr.race(citizen.race)} · {tr(citizen.gender)} · {tr.age(citizen.age)}
          {citizen.spouseName && <small className="block">{tr("Spouse:")} {citizen.spouseName}</small>}
        </div>
      </div>
      {!isDead ? <>
        <section>
          <h3>{pl?"Zdrowie":"Health"}</h3>
          <div data-controls>
            {(["healthy","exhausted","injured"] as const).map(status=>
              <button key={status} aria-pressed={citizen.status===status}
                disabled={busy || citizen.status===status || (status==="exhausted" && citizen.status==="injured")}
                onClick={()=>status==="injured" && citizen.buildingId ? setPendingAction("injure") : act({action:"set_status",status})}>
                {tr.individual(status==="healthy"?"Healthy":status==="exhausted"?"Exhausted":"Injured",citizen.gender)}
              </button>)}
            {citizen.status==="injured" && <button disabled={!recovery || busy} onClick={()=>setPendingAction("treat")}>
              {recovery ? tr.format("Treat at Temple · {0}% recovery",recovery) : tr("Temple in ruins")}
            </button>}
          </div>
        </section>
        <section>
          <h3>{pl?"Obecność":"Presence"}</h3>
          <div data-controls>
            {[false,true].map(away=><button key={String(away)} aria-pressed={!!citizen.away===away}
              disabled={busy || !!citizen.away===away || (builderLocked && away)}
              onClick={()=>act({action:"toggle_away"})}>
              {away ? tr.individual("Away",citizen.gender) : pl?"W mieście":"In town"}
            </button>)}
            {!!citizen.offDuty && <span>{tr("Off duty · 1 day")}</span>}
          </div>
        </section>
        <section>
          <h3>{pl?"Miejsce pracy":"Workplace"}</h3>
          <p>{citizen.buildingId ? tr(citizen.buildingName??citizen.buildingId) : tr("Unassigned")}</p>
          {builderLocked ? <p className="text-amber-300">{pl ? "Trwa budowa" : "Construction in progress"} · {tr(constructionName)}</p> :
          (canWorkNow || isNotable) && <div data-controls>
            <select aria-label={tr("Assign to…")} value={assignTarget} onChange={e=>setAssignTarget(e.target.value)}>
              <option value="">{tr("Assign to…")}</option>
              {(isNotable ? availableNotableBuildings : availableBuildings).map(b=>{
                const {current,max}=getWorkerSlots(b);
                return <option key={b.id} value={b.id}>{tr(b.name)}{!isNotable && " · "+current+"/"+max}</option>;
              })}
            </select>
            <button disabled={busy || !assignTarget} onClick={handleAssign}>{citizen.buildingId ? (pl?"Przenieś":"Transfer") : tr("Assign")}</button>
            {citizen.buildingId && <button disabled={busy} onClick={()=>act({action:"unassign"})}>{tr("Unassign")}</button>}
          </div>}
        </section>
        <section>
          <h3>{pl?"Publikacja i rola":"Publication & role"}</h3>
          <div data-controls>
            <button disabled={busy} onClick={()=>act({action:"set_draft",draft:!citizen.draft})}>{citizen.draft?tr("Publish"):tr("Move to Drafts")}</button>
            <button disabled={busy} onClick={()=>act({action:"toggle_concealed"})}>{citizen.concealed?tr("Reveal (Concealed)"):tr("Conceal")}</button>
            <button disabled={busy} onClick={()=>isNotable ? setPendingAction("set_notable") : act({action:"set_notable"})}>{isNotable?tr("Demote Notable"):tr("Make Notable")}</button>
          </div>
        </section>
      </> : <p>{tr.individual("Deceased",citizen.gender)} · {citizen.deceasedDate}</p>}
      <section data-danger>
        <div data-controls>
          {!isDead && <button disabled={busy} onClick={()=>setPendingAction("decease")}>{tr("Decease")}</button>}
          {!isDead && !isNotable && <button disabled={busy} onClick={()=>setPendingAction("banish")}>{tr("Banish")}</button>}
          <button disabled={busy} onClick={()=>setPendingAction("delete")}>{tr("Delete Permanently")}</button>
        </div>
      </section>

      {/* Inline confirmation */}
      {pendingAction && (
        <Editor title={tr("Confirm")} close={()=>setPendingAction(null)}>
        <div className="flex flex-wrap items-center gap-3">

          <p className="flex-1 text-xs text-red-300">
            {pendingAction==="injure" && (pl?"Oznaczenie rany usunie przydział do pracy. Kontynuować?":"Marking this citizen injured removes their assignment. Continue?")}
            {pendingAction==="treat" && (pl?`Ryzyko śmierci wynosi ${100-recovery}%. Rozpocząć leczenie?`:`Risk of death is ${100-recovery}%. Proceed with treatment?`)}
            {pendingAction==="set_notable" && (pl?"Zmiana roli usunie stanowisko, opisy, portret i animację. Kontynuować?":"Demotion clears the title, descriptions, portrait and animation. Continue?")}
            {pendingAction === "decease" && tr.format("Mark {0} {1} as deceased?", citizen.firstName, citizen.lastName)}
            {pendingAction === "banish" && tr.format("Banish {0} {1} from Leilon? This cannot be undone.", citizen.firstName, citizen.lastName)}
            {pendingAction === "delete" && tr.format("Permanently delete {0} {1} from the game? This cannot be undone.", citizen.firstName, citizen.lastName)}
          </p>
          <button
            disabled={busy} onClick={handleConfirmPending}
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
        </Editor>
      )}

      </>}
      {section==="traits" && <CitizenTraitsEditor citizen={citizen} onSaved={onRefresh} onClose={()=>setSection("overview")} />}
      {section==="memories" && <CitizenMemoriesEditor citizenId={citizen.id} />}
      {section==="family" && <CitizenRelationshipsEditor citizenId={citizen.id} onSaved={onRefresh} onCancel={()=>setSection("overview")} />}
      {section==="experience" && !isNotable && <CitizenExperienceEditor citizen={citizen} onSaved={onRefresh} onCancel={()=>setSection("overview")} />}
      {/* Inline edit form */}
      {editing && (
        <form onSubmit={handleSaveEdit} className="mt-3 space-y-2 border-t border-stone-800/60 pt-3">
          <div data-fields>
            {(["firstName","lastName","age","notes"] as const).map((field,i)=>
              <label key={field}>{tr(["First name","Last name","Age","Notes (optional)"][i])}
                <input className={fieldCls} type={field==="age"?"number":"text"} required={field==="firstName"||field==="age"}
                  min={0} max={500} value={editForm[field]} onChange={e=>setEditForm({...editForm,[field]:e.target.value})}/>
              </label>)}
            <label>{tr("Race")}<select className={fieldCls} value={editForm.race} onChange={e=>setEditForm({...editForm,race:e.target.value})}>
              {Array.from(new Set([...RACES,citizen.race])).map(r=><option key={r} value={r}>{tr.race(r)}</option>)}
            </select></label>
            <label>{tr("Gender")}<select className={fieldCls} value={editForm.gender} onChange={e=>setEditForm({...editForm,gender:e.target.value})}>
              <option value="male">{tr("Male")}</option><option value="female">{tr("Female")}</option>
            </select></label>
          </div>
          {isNotable && (
            <div data-fields className="border-t border-stone-700 pt-4">
              <label>{tr("Role")}
              <input className={`${fieldCls} w-40`} placeholder={tr("Title / role (e.g. Innkeeper)")}
                value={editForm.npcRole}
                onChange={(e) => setEditForm((f) => ({ ...f, npcRole: e.target.value }))} />
              </label>
              <div className="min-w-0 text-xs text-stone-300">{tr("Portrait")}
              <PortraitField
                value={editForm.portrait}
                onChange={(v) => setEditForm((f) => ({ ...f, portrait: v }))}
                fieldCls={fieldCls}
              />
              </div>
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
          <button disabled={busy} type="submit" className="rounded bg-amber-700 px-3 py-1 text-xs font-semibold text-amber-100 transition hover:bg-amber-600">
            {tr("Save")}
          </button>
        </form>
      )}

      {/* Notes (read-only) */}
      {section==="overview" && citizen.notes && (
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
