"use client";

import { ResourceIcon, GoldIcon, MaterialsIcon, FoodIcon } from "@/components/hud/CityIcons";
import { resourceDisplay } from "@/lib/resource-display";

import { useTranslation } from "@/lib/i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, Search, Users } from "lucide-react";
import { useCityUpdate } from "@/lib/sseClient";
import { daysOfSupply, type EconomyBuilding, type EconomySnapshot, type EconomyWorker, type Resource } from "@/lib/economy";
import { useIsMobile } from "@/lib/useMediaQuery";
import styles from "./CivicFilters.module.css";
import type { CitizenAssignmentOptions, CitizenWithDetails } from "@/lib/types";
import RebuildingLedger from "./RebuildingLedger";
import PopulationLedger from "./PopulationLedger";
import ResourceHistoryChart from "./ResourceHistoryChart";
import CivicFilter from "./CivicFilter";
import CivicModal from "./CivicModal";
import CitizenProfile from "./CitizenProfile";

const SECTIONS = ["Rebuilding", "Balance", "Population", "Workplaces", "History"] as const;
const RESOURCES = ["gold", "materials", "food"] as const;
const RESOURCE_LABELS = { gold: "Gold", materials: "Materials", food: "Food" } as const;
const ICONS = { gold: GoldIcon, materials: MaterialsIcon, food: FoodIcon };
type Filter = "All" | "Production" | "Support" | "Needs attention";
type Profiles = { citizens: CitizenWithDetails[]; assignment: CitizenAssignmentOptions; isDm: boolean };

export default function EconomyOverlay({ onClose }: { onClose: () => void }) {
  const tr = useTranslation();
  const { number, signed } = resourceDisplay(tr.language);
  const isMobile = useIsMobile();
  const [selected, setSection] = useState<typeof SECTIONS[number]>("Rebuilding");
  const request = useRef<AbortController | null>(null);
  const [data, setData] = useState<EconomySnapshot | null>(null);
  const section = selected==="Rebuilding" && !data?.rebuilding ? "Balance" : selected;
  const [profiles, setProfiles] = useState<Profiles | null>(null);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState<Filter>("All");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [profileId, setProfileId] = useState<number | null>(null);
  const [horizon, setHorizon] = useState<10 | 30>(10);
  const load = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    try {
      const responses = await Promise.all(["/api/economy", "/api/citizens"].map((url) => fetch(url, { signal: controller.signal, cache: "no-store" })));
      if (responses.some((r) => !r.ok)) throw new Error("Could not load economy");
      const [economy, people] = await Promise.all(responses.map((r) => r.json()));
      if (!controller.signal.aborted) { setData(economy); setProfiles(people); setError(false); }
    } catch { if (!controller.signal.aborted) setError(true); }
  }, []);
  useEffect(() => {
    void load();
    return () => { request.current?.abort(); };
  }, [load]);
  useCityUpdate(load);
  const citizen = profiles?.citizens.find((c) => c.id === profileId);
  const rows = data?.buildings.filter((b) => tr(b.name).toLowerCase().includes(query.toLowerCase()) &&
    (filter === "All" || (filter === "Needs attention" ? b.attention.length > 0 : b.category === filter.toLowerCase()))) ?? [];
  const vacancies = data?.buildings.reduce((n, b) => n + b.vacancies, 0) ?? 0;

  return <>
    <CivicModal navigation className="civic-ledger economy-dialog" title={tr("Economy")} subtitle={tr("Leilon’s Resources & Workforce")} onClose={onClose}>
      <div className={styles.toolbar}>
        <div className={styles.filters} data-grouped role="group" aria-label={tr("Economy sections")}>
          {SECTIONS.filter(name=>name!=="Rebuilding" || data?.rebuilding).map(name => <CivicFilter key={name} active={section === name} onClick={() => setSection(name)}>{name === "Rebuilding" ? (tr.language === "pl" ? "Odbudowa" : "Rebuilding")
            : name === "Balance" ? (tr.language === "pl" ? "Bilans" : "Balance") : tr(name)}</CivicFilter>)}
        </div>
      </div>
      <div className="economy-body" key={section}>
        {error && <p role="alert" className="economy-error">{tr("Could not refresh the ledger.")} {data && tr("Showing the last loaded figures.")} <button type="button" onClick={() => void load()}>{tr("Try again")}</button></p>}
        {!data && !error && <p role="status">{tr("Loading production and staffing…")}</p>}
        {data && <>
          {section === "Balance" && <>
            <div className="economy-resources">{RESOURCES.map((resource) => {
              const Icon = ICONS[resource];
              const label = tr(RESOURCE_LABELS[resource]);
              const supply = daysOfSupply(data.stock[resource], data.rates[resource]);
              return <section className="economy-resource" key={resource} aria-label={label}>
                <div className="economy-label"><Icon size={19} />{label}</div>
                <div className="economy-stock">{number(data.stock[resource])}<span className={data.rates[resource] < 0 ? "economy-negative" : "economy-positive"}>{signed(data.rates[resource])}<small> {tr("/ day")}</small></span></div>
                <p>{supply !== null ? tr.format("{0} days of reserves at current rates", number(supply)) : tr("Reserves are stable or growing")}</p>
              </section>;
            })}</div>
            <div className="economy-context"><span>{tr("Wages")} <b><ResourceIcon resource="gold"/> {number(data.rates.wages)} {tr("gold / day")}</b></span><span>{tr("Food consumption")} <b><ResourceIcon resource="food"/> {number(data.rates.foodConsumption)} {tr("/ day")}</b></span><span>{tr("Morale")} <b>{signed(data.morale)}{tr("% production")}</b></span><span><Users size={13} /> <b>{data.freeWorkers}</b> {tr("available workers ·")} <b>{vacancies}</b> {tr("open positions")}</span></div>
            <details className="economy-forecast-disclosure">
              <summary>{tr("Food consumption · daily portions")}</summary>
              <div className="economy-context">
                <span>{tr("Adults")} <b>{number(data.foodGroups.Citizen)}</b></span>
                <span>{tr("Children")} <b>{number(data.foodGroups.Child)}</b></span>
                <span>{tr("Elders")} <b>{number(data.foodGroups.Elder)}</b></span>
                <span>{tr("Personal traits")} <b>{signed(data.rates.foodConsumption - data.foodGroups.Citizen - data.foodGroups.Child - data.foodGroups.Elder)}</b></span>
                <span>{tr("Total")} <b><ResourceIcon resource="food"/> {number(data.rates.foodConsumption)}</b></span>
              </div>
              <p className="economy-note">{tr("Race sets the base ration. Children eat half, elders eat three quarters. Residents out of town use no supplies.")}</p>
            </details>
            {!data.professionsEnabled && <p className="economy-note">{tr("Trade bonuses and experience progression are inactive. Production uses the current base rates; skill levels below show each resident’s training.")}</p>}
            <details className="economy-forecast-disclosure" open={!isMobile}><summary>{tr("Reserve outlook · 10 / 30 days")}</summary><section className="economy-forecast">
              <div><h3>{tr("Reserve outlook")}</h3><p>{tr("Fixed staffing and morale. The Barge Yard uses materials available at the start of each day. Projects, spending, skill changes and future luck rolls are excluded.")}</p></div>
              <div className="economy-horizon" aria-label={tr("Forecast period")}>{([10, 30] as const).map((days) => <CivicFilter key={days} active={horizon === days} onClick={() => setHorizon(days)}>{days} {tr("days")}</CivicFilter>)}</div>
              <div className="economy-projection">{RESOURCES.map((r) => <span key={r}><ResourceIcon resource={r}/> {tr.resource(r)}<b className={data.outlook[horizon][r] < 0 ? "economy-negative" : ""}>{number(data.outlook[horizon][r])}</b></span>)}</div>
            </section></details>
            <section><h3 className="mb-3">{tr("City balance · per day")}</h3>
              <LedgerLine label={tr("Buildings, after wages")} values={Object.fromEntries(RESOURCES.map((r) => [r, data.buildings.reduce((n, b) => n + b.production[r], 0)])) as Record<Resource, number>} />
              {RESOURCES.some((r) => data.otherActivity[r] !== 0) && <LedgerLine label={tr("Other city activity")} values={data.otherActivity} />}
              <LedgerLine label={tr("Residents’ food consumption")} values={{ gold: 0, materials: 0, food: -data.rates.foodConsumption }} />
              {RESOURCES.some((r) => Math.abs(data.rounding[r]) > 0.00001) && <LedgerLine label={tr("Rounding adjustment")} values={data.rounding} />}
              <LedgerLine label={tr("Net daily balance")} values={data.rates} total />
            </section>
          </>}
          {section === "Rebuilding" && data.rebuilding && <RebuildingLedger data={data.rebuilding} achievements={data.achievements} />}
          {section === "Population" && <PopulationLedger population={data.population} />}
          {section === "Workplaces" && <>
            <div className="economy-section-heading"><h3>{tr("Buildings & workplaces")}</h3><span>{data.buildings.length} {tr("in the ledger")}</span></div>
            <div className="economy-toolbar"><div className="economy-filters">{(["All", "Production", "Support", "Needs attention"] as Filter[]).map((value) => <CivicFilter key={value} active={filter === value} onClick={() => setFilter(value)}>{tr(value)}</CivicFilter>)}</div><label className="economy-search"><Search size={14} /><input aria-label={tr("Search buildings")} placeholder={tr("Find a building…")} value={query} onChange={(e) => setQuery(e.target.value)} /></label></div>
            <p className="economy-note">{tr("Daily figures include morale. Gold is after wages; food here is before residents’ consumption. Staffing counts regular workers; notables contribute separately.")}</p>
            <div className="economy-table-heading" aria-hidden="true"><span>{tr("Workplace")}</span><span>{tr("Crew / fit")}</span><span>{tr("Gold / day")}</span><span>{tr("Materials / day")}</span><span>{tr("Food / day")}</span><span /></div>
            <div className="economy-buildings">{rows.map((building) => <BuildingRow key={building.id} building={building} expanded={expanded === building.id} enabled={data.professionsEnabled} onToggle={() => setExpanded(expanded === building.id ? null : building.id)} onCitizen={setProfileId} />)}</div>
            {!rows.length && <p className="economy-empty">{tr("No buildings match this view.")}</p>}
          </>}
          {section === "History" && (data.history
            ? <ResourceHistoryChart history={data.history} currentDate={data.date} />
            : <p className="economy-empty">{tr("No resource history recorded yet.")}</p>)}
        </>}
      </div>
    </CivicModal>
    {citizen && profiles && data && <CitizenProfile key={citizen.id} citizen={citizen} professionsEnabled={data.professionsEnabled} isDm={profiles.isDm} assignment={profiles.assignment} onRefresh={load} constructionName={profiles.assignment.constructionName} workplaceAvailable={profiles.assignment.locations.some((b) => b.id === citizen.buildingId && !b.unavailableReason)} onClose={() => setProfileId(null)} onViewCitizen={setProfileId} />}
  </>;
}

function BuildingRow({ building: b, expanded, enabled, onToggle, onCitizen }: { building: EconomyBuilding; expanded: boolean; enabled: boolean; onToggle: () => void; onCitizen: (id: number) => void }) {
  const tr = useTranslation();
  const { number, signed } = resourceDisplay(tr.language);
  return <article className={`economy-building ${expanded ? "is-expanded" : ""}`}>
    <button type="button" className="economy-building-summary" aria-expanded={expanded} aria-controls={`economy-detail-${b.id}`} onClick={onToggle}>
      <div className="economy-building-name"><strong>{tr(b.name)}</strong><small>{b.status === "active" ? tr(b.level.replace("_", " ")) : b.status === "closed" ? tr("Closed") : b.status === "ruined" ? tr("Ruined · restoration opportunity") : tr("Under construction")}{b.attention.length > 0 && <span className="economy-attention-dot" aria-label={tr("Needs attention")} />}</small></div>
      <div className="economy-crew-summary">{b.capacity > 0 ? <><b>{b.assignedWorkers} / {b.capacity}</b><small>{b.averageProficiency !== null ? `${b.averageProficiency}% ${tr(enabled ? "proficiency" : "training")}` : tr("Regular workers")}{b.notableWorkers > 0 && tr.format(" · +{0} notable", b.notableWorkers)}</small></> : <small>{b.category === "production" ? tr("Building output") : tr("City service")}</small>}</div>
      {RESOURCES.map((r) => <div key={r} className={`economy-rate ${b.production[r] < 0 ? "economy-negative" : b.production[r] > 0 ? "economy-positive" : ""}`}><small><ResourceIcon resource={r}/> {tr.resource(r)} {tr("/ day")}</small>{signed(b.production[r])}</div>)}
      <ChevronDown size={16} className="economy-chevron" />
    </button>
    {expanded && <div className="economy-detail" id={`economy-detail-${b.id}`}>
      <div className="economy-detail-facts"><span>{tr("Wages")} <b><ResourceIcon resource="gold"/> {number(b.wages)} {tr("gold / day")}</b></span>{b.wagePerUnit && <span>{tr("Labour cost")} <b><ResourceIcon resource="gold"/> {number(b.wagePerUnit.gold)} {tr("gold /")} {tr(b.wagePerUnit.resource)}</b></span>}{b.service && <span>{tr(b.service)}</span>}</div>
      {b.attention.length > 0 && <ul className="economy-alerts">{b.attention.map((message) => <li key={message}>{tr(message)}</li>)}</ul>}
      <div className="economy-crew-grid"><section><h4>{b.trade ? tr.format("{0} · assigned residents", tr(b.trade)) : tr("Assigned residents")}</h4>{b.workers.length ? b.workers.map((worker, i) => <Worker key={worker.id ?? `concealed-${i}`} worker={worker} onCitizen={onCitizen} />) : <p className="economy-note">{b.capacity > 0 ? tr("No residents assigned.") : tr("This building’s output does not require worker positions.")}</p>}</section>
        {b.capacity > 0 && <section><h4>{tr("Available candidates")}</h4><p className="economy-note">{b.trade ? tr("Unassigned residents, ranked by relevant experience. Moving a specialist also changes their practice.") : tr("Helpers need no specific trade. Existing skills can decay while helping.")}</p>{b.candidates.length ? b.candidates.map((worker) => <Worker key={worker.id} worker={worker} onCitizen={onCitizen} />) : <p className="economy-note">{b.vacancies === 0 ? tr("No open active positions.") : tr("No available candidates.")}</p>}</section>}
      </div>
    </div>}
  </article>;
}
function Worker({ worker: w, onCitizen }: { worker: EconomyWorker; onCitizen: (id: number) => void }) {
  const tr = useTranslation();
  return <div className="economy-worker"><div>{w.id !== null ? <button type="button" onClick={() => onCitizen(w.id!)}>{w.name}</button> : <span>{w.name}</span>}{w.exhausted && <small className="economy-negative">{tr("Exhausted · 25% output")}</small>}{w.traits.length > 0 && <small>{w.traits.map(tr).join(" · ")}</small>}{w.strongerTrade && <small>{tr("Stronger training:")} {tr(w.strongerTrade)}</small>}</div><span className={!w.working ? "economy-negative" : ""}>{!w.working ? tr(w.reason) : w.notable ? tr("Notable · no wages") : `${tr(w.level ?? "Worker")}${w.proficiency !== null ? ` · ${w.proficiency}%` : ""}`}</span></div>;
}
function LedgerLine({ label, values, total }: { label: string; values: Record<Resource, number>; total?: boolean }) {
  const tr = useTranslation();
  const { signed } = resourceDisplay(tr.language);
  return <div className={`economy-ledger-line ${total ? "is-total" : ""}`}><span>{tr(label)}</span>{RESOURCES.map((r) => <span key={r} className={values[r] < 0 ? "economy-negative" : ""}><span className="economy-ledger-resource"><ResourceIcon resource={r}/><small>{tr.resource(r)}</small></span><strong>{signed(values[r])}</strong></span>)}</div>;
}
