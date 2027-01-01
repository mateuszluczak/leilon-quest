"use client";
import { templeService } from "@/lib/traits";
import { ResourceIcon } from "@/components/hud/CityIcons";
import dynamic from "next/dynamic";
import Editor from "./Editor";
import StaffEditor from "./StaffEditor";
import { readLand, limitMessage, constructionCapacity, constructionSummary, checkConstruction, buildingCrew, plotProjects, type Capacity } from "@/lib/plots";
import { useTranslation } from "@/lib/i18n";
import { missingSpriteWarning } from "@/lib/building-sprites";
import { PALISADE_PROJECT } from "@/lib/gates";

import { guildDowngradeBlocked, guildRequirement, levels, tierOf } from "@/lib/guild";
import { dailyCrewTotals, daysBetween } from "@/lib/resources";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Lock, CheckCircle2, Wrench } from "lucide-react";
import type { BuildingWithNpcs, UpgradeQuest } from "@/lib/types";
import type { City } from "@/lib/schema";
import {
  BUILDING_BLUEPRINTS, campEffect, isBuildingClosed,
  nextBuildingLevel,
  PREV_LEVEL,
  LEVEL_LABEL,
  PALISADE_UPGRADES, palisadeBonus, palisadeUpgrade,
  type Level,
  type LevelStats,
} from "@/lib/game-data";
import { formatHarptosDate } from "@/lib/harptos";

const subscribeLocal = () => () => {};
const localDevelopment = () => process.env.NODE_ENV==="development" && ["localhost","127.0.0.1","[::1]"].includes(location.hostname);
const BuildingPreview = dynamic(()=>import("./BuildingPreview"),{ssr:false});

const LEVEL_BADGE: Record<Level, string> = {
  ruined:  "bg-red-900/50 text-red-400",
  level_1: "bg-stone-700/60 text-stone-300",
  level_2: "bg-amber-800/60 text-amber-300",
  level_3: "bg-amber-600/60 text-amber-200",
  level_4: "bg-amber-600/60 text-amber-200",
};

interface BuildingManagerProps {
  sprites: string[];
  gateGuards?: number;
  buildings: BuildingWithNpcs[];
  city: City;
  onAction: (url: string, body: object) => Promise<void>;
}

export default function BuildingManager({
  sprites,
  gateGuards = 0,
  buildings,
  city,
  onAction,
}: BuildingManagerProps) {
  const tr = useTranslation();
  const local=useSyncExternalStore(subscribeLocal,localDevelopment,()=>false);
  const [preview,setPreview]=useState(false);
  const [selected,setSelected] = useState<string>();
  const [section,setSection]=useState("level");
  function inspect(id:string, tab=selected ? section : "level") {
    const wall = id==="palisade";
    const staffAvailable=!wall || city.palisadeLevel>=2;
    const available=tab==="staff" ? staffAvailable : !wall || tab==="map";
    setSection(available ? tab : "level");
    setSelected(id);
  }
  const current = buildings.find(b=>b.id===selected);
  const land=readLand(city.plotState);
  const cap=constructionCapacity(city,buildings,land);
  const project = buildings.find(b=>b.id===PALISADE_PROJECT);
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const [status,setStatus] = useState("all");
  const pl = tr.language === "pl";
  const hidden = new Set<string>(JSON.parse(city.hiddenBuildings));
  const concealed = new Set<string>(JSON.parse(city.concealedBuildings));
  const visibility = (id:string)=>hidden.has(id)?"hidden":concealed.has(id)?"concealed":"visible";
  const labels = {
    visible:pl?"Widoczny":"Visible",
    concealed:pl?"Ukryte szczegóły":"Details concealed",
    hidden:pl?"Poza mapą":"Hidden from map",
  };
  const filters = [
    ["all",pl?"Wszystkie":"All"],["construction",pl?"W budowie":"Under construction"],
    ["closed",pl?"Zamknięte":"Closed"],["ruined",pl?"Ruiny":"Ruined"],
    ["staffed",pl?"Z obsadą":"Staffed"],
    ["vacancies",pl?"Wolne miejsca":"Vacancies"],
    ["quest",pl?"Rozbudowa wymaga zadania":"Quest blocks upgrade"], ...Object.entries(labels),
  ];
  const filtered = buildings.filter(b => {
    if (b.id === PALISADE_PROJECT || ![tr(b.name),b.name].some(n=>n.toLowerCase().includes(query))) return false;
    if (Object.hasOwn(labels,status)) return visibility(b.id)===status;
    if (status==="construction") return !!b.upgradeEndDate;
    if (status==="closed") return b.level!=="ruined" && !b.upgradeEndDate && isBuildingClosed(b);
    if (status==="ruined") return b.level==="ruined" && !b.upgradeEndDate;
    if (status==="quest") return !!nextBuildingLevel(b.id, b.level as Level) && !b.upgradeEndDate && !!b.upgradeQuest && b.upgradeQuest.status!=="completed";
    if (status==="vacancies") return b.level!=="ruined" && !hidden.has(b.id) &&
      b.workers+(b.reservedSlots??0)<BUILDING_BLUEPRINTS[b.id][b.level as Level].workersMax;
    if (status==="staffed") return b.workers>0 || (b.notableWorkers??0)>0;
    return true;
  });
  const showWall = [tr("Palisade"),"City Walls","Palisade","Palisada"].some(n=>n.toLowerCase().includes(query)) &&
    (status==="all" || (status==="construction" && buildings.some(b=>b.id===PALISADE_PROJECT && b.upgradeEndDate)) ||
      (status==="vacancies" && city.palisadeLevel>=2 && gateGuards<4) || (status==="staffed" && !!gateGuards) || (status==="ruined" && !city.palisadeLevel && !buildings.some(b=>b.id===PALISADE_PROJECT)));
  const guild = buildings.find(b => b.id === "builders_guild");
  return (
    <div data-manager>
      <p className="mb-3 text-sm text-amber-200">{constructionSummary(cap,pl)}</p>
      {plotProjects(land).map(housingProject=><div key={housingProject.id} className="mb-3 flex flex-wrap items-center gap-3 rounded border border-amber-900/60 p-3 text-sm text-amber-200">
        <strong>{pl?"Działka":"Plot"} {housingProject.id}</strong>
        {housingProject.target===0 ? (pl?"Rozbiórka":"Demolition") : housingProject.design?.startsWith("farm")?(pl?"Budowa farmy":"Farm construction"):(pl?"Budowa domu":"House construction")}
        {" · "}{formatHarptosDate(housingProject.due)}
        <button className="ml-auto rounded border border-emerald-800 px-3 py-1 text-emerald-300" onClick={()=>{
          if(window.confirm(pl ? `Zakończyć prace na działce ${housingProject.id} teraz, bez dodatkowych kosztów?` : `Finish work on plot ${housingProject.id} now at no extra cost?`)){
            void onAction("/api/admin/buildings",{action:"finish_plot",buildingId:"plot-"+housingProject.id,expectedDue:housingProject.due});
          }
        }}>{pl?"Zakończ teraz":"Finish now"}</button>
        <button className="rounded border border-red-800 px-3 py-1 text-red-300" onClick={()=>{
          if(window.confirm(cancelWarning(cancellation(city,buildings,"plot-"+housingProject.id)!,pl))) {
            void onAction("/api/admin/buildings", {action:"cancel_upgrade",buildingId:"plot-"+housingProject.id,expectedDue:housingProject.due});
          }
        }}>{pl?"Anuluj prace":"Cancel work"}</button>
      </div>)}
      <div className="flex flex-wrap items-center gap-2">
      <button className="rounded-lg border border-amber-700 px-3 py-2 text-sm text-amber-300" data-preview onClick={()=>setPreview(true)}>
        {pl?"Narzędzia deweloperskie · Podgląd poziomów":"Developer tools · Level preview"}
      </button>
      {local && <a className="rounded-lg border border-amber-700 px-3 py-2 text-sm text-amber-300" href="/?sandbox=1" target="_blank" rel="noopener">
        {pl?"Otwórz sandbox ↗":"Open sandbox ↗"}
      </a>}
      {preview && <BuildingPreview city={city} buildings={buildings} sprites={sprites} close={()=>setPreview(false)}/>}
      <input
        type="search"
        placeholder={tr("Search buildings…")}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full max-w-xs rounded-lg border border-stone-700/60 bg-stone-800/60 px-3 py-2 text-sm text-stone-100 placeholder-stone-600 focus:border-amber-600/60 focus:outline-none"
      />

      <select aria-label={pl?"Stan budynku":"Building status"} value={status} onChange={e=>setStatus(e.target.value)}
        className="rounded-lg border border-stone-700 bg-stone-800 px-3 py-2">
        {filters.map(([id,label])=><option key={id} value={id}>{label}</option>)}
      </select>
      <span className="text-sm text-stone-400">{pl?"Wyniki":"Results"} · {filtered.length+Number(showWall)}</span>
      </div>
      <div data-workspace>
      <div data-list>
      <div data-directory>
        <div><span>{pl?"Budynek":"Building"}</span><span>{tr("Level")}</span><span>{pl?"Obsada":"Staff"}</span><span>{pl?"Stan":"Status"}</span></div>
        {showWall && <article data-current={selected==="palisade"}>
          <button data-record onClick={()=>inspect("palisade")}>
            <strong>{tr("Palisade")}</strong><span>{city.palisadeLevel || tr("Ruined")}</span>
            <span>{city.palisadeLevel>=2 ? (gateGuards??0)+" / 4" : "—"}</span>
            <span>{project?.id===PALISADE_PROJECT && project.upgradeEndDate ? formatHarptosDate(project.upgradeEndDate) : "—"}</span>
          </button>
          <div data-shortcuts>
            <button onClick={()=>inspect("palisade","level")}>{pl?"Rozbudowa":"Upgrade"}</button>
            {city.palisadeLevel>=2 && <button onClick={()=>inspect("palisade","staff")}>{pl?"Obsada":"Staff"}</button>}
            <button onClick={()=>inspect("palisade","map")}>{pl?"Mapa":"Map"}</button>
          </div>
        </article>}
        {filtered.map(b=>{
          const max = BUILDING_BLUEPRINTS[b.id][b.level as Level].workersMax;
          const closed = b.level!=="ruined" && isBuildingClosed(b);
          return <article key={b.id} data-current={selected===b.id}>
            <button data-record onClick={()=>inspect(b.id)}>
            <strong>{tr(b.name)}{visibility(b.id)!=="visible" && <small>{labels[visibility(b.id)]}</small>}</strong>
            <span>{b.id==="settlers_camp"?"—":tr(LEVEL_LABEL[b.level as Level])}</span>
            <span>{max ? (b.workers+(b.reservedSlots??0))+" / "+max : b.notableWorkers?"":"—"}{b.notableWorkers ? (max?" + ":"")+b.notableWorkers+" NPC" : ""}</span>
            <span className={b.upgradeEndDate?"text-amber-300":closed?"text-red-300":""}>
              {b.upgradeEndDate ? (pl?"Do ":"Until ")+formatHarptosDate(b.upgradeEndDate)
                : hidden.has(b.id) ? (pl?"Wyłączony":"Disabled")
                : b.level==="ruined" ? "—" : closed ? tr("Closed") : (pl?"Aktywny":"Active")}
            </span>
            </button>
            <div data-shortcuts>
              <button onClick={()=>inspect(b.id,"level")}>{b.id==="settlers_camp"?(pl?"Obóz":"Camp"):pl?"Rozbudowa":"Upgrade"}</button>
              <button onClick={()=>inspect(b.id,"staff")}>{pl?"Obsada":"Staff"}</button>
              <button onClick={()=>inspect(b.id,"production")}>{pl?"Produkcja":"Production"}</button>
              <button onClick={()=>inspect(b.id,"map")}>{pl?"Mapa":"Map"}</button>
            </div>
          </article>;
        })}
      </div>
      {!filtered.length && !showWall && <p>{pl?"Brak pasujących budynków":"No matching buildings"}</p>}
      </div>
      {selected && <Editor dock key={selected} title={current ? tr(current.name) : tr("Palisade")} close={()=>setSelected(undefined)}>
        <div data-inspector>
        <nav>
          {Object.entries({
            level:selected==="settlers_camp"?(pl?"Obóz":"Camp"):pl?"Rozbudowa":"Upgrade",
            ...((current || city.palisadeLevel>=2) && {staff:pl?"Obsada":"Staff"}),
            ...(current && {production:pl?"Produkcja":"Production", description:tr("Description")}),
            map:pl?"Mapa":"Map",
          }).map(([id,label])=><button key={id} aria-pressed={section===id} onClick={()=>setSection(id)}>{label}</button>)}
        </nav>
        {section==="map" && (current ? <>
        <label className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {tr("Building Visibility")}
          <select className="rounded border border-stone-600 bg-stone-800 px-3 py-2" value={visibility(current.id)}
            onChange={e=>onAction("/api/admin/settings",{visibility:{id:current.id,mode:e.target.value}})}>
            <option value="visible">{pl?"Widoczny z nazwą i poziomem":"Show name and level"}</option>
            <option value="concealed">{pl?"Pokaż bez nazwy i poziomu":"Hide name and level"}</option>
            <option value="hidden">{pl?"Usuń z mapy i gospodarki":"Hide from map and economy"}</option>
          </select>
        </label>
        <MapPositionEditor building={current} onAction={onAction} />
        </> : <PalisadePositionEditor mapX={city.palisadeMapX} mapY={city.palisadeMapY} onAction={onAction} />)}
        {section==="description" && current && <DescriptionEditor building={current} onAction={onAction} />}
        {section==="staff" && <StaffEditor id={selected} ruined={current?.level==="ruined"} locked={selected==="builders_guild" && cap.running>0}
          capacity={current ? BUILDING_BLUEPRINTS[current.id][current.level as Level].workersMax : city.palisadeLevel>=2?4:0}
          onAction={onAction} />}
        {section==="production" && current && <ResourceEditor key={current.level} building={current} onAction={onAction}/>}
        {section==="level" && (current ? <BuildingCard sprites={sprites} building={current} city={city} buildings={buildings} onAction={onAction}/>
          : <PalisadeCard gateGuards={gateGuards} guildTier={tierOf(guild?.level)}
            cap={cap} construction={project} city={city} onAction={onAction} />)}
        </div>
      </Editor>}
      </div>
    </div>
  );
}

function CrewNotice({required,reason,cap}:{cap:Capacity;required:number;reason:ReturnType<typeof checkConstruction>}) {
  const tr=useTranslation();
  return <p className="mb-2 text-sm text-amber-200">{tr("Required builders")} · {required}
    {reason && " · "+(reason==="crew"?tr("Not enough available builders."):limitMessage(reason,cap,tr.language==="pl"))}</p>;
}

function PalisadeCard({
  cap, construction,
  gateGuards,
  guildTier,
  city,
  onAction,
}: {
  cap: Capacity;
  construction?: BuildingWithNpcs;
  gateGuards: number;
  guildTier: number;
  city: City;
  onAction: (url: string, body: object) => Promise<void>;
}) {
  const tr = useTranslation();
  const level = city.palisadeLevel;
  const upgradeLabel = level ? `Level ${level} · ${PALISADE_UPGRADES[level - 1].name}` : "Ruined";
  const next = palisadeUpgrade(level);
  const required = buildingCrew("palisade",level+1);
  const reason = next && checkConstruction(cap,required,true);
  const due = construction?.id === PALISADE_PROJECT ? construction.upgradeEndDate : null;
  const remaining = due ? daysBetween(city.currentDate, due) : 0;
  const cost = next?.cost;
  const requirement = next ? guildRequirement("palisade", level + 1, guildTier) : null;
  const cantAfford = !!cost && (city.gold < cost.gold || city.materials < cost.materials);


  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">

          <span className={`rounded px-2 py-0.5 text-xs font-semibold ${LEVEL_BADGE[levels[level]]}`}>
            {tr(upgradeLabel)}
          </span>
        </div>
        <span className="text-xs text-stone-500">{level >= 2 && tr.format("{0}/4 guards · ", gateGuards)}{tr("Town safety +")}{palisadeBonus(level, gateGuards)} {tr("points")}</span>
      </div>

      {due && <p className="mb-2 text-sm text-amber-300">{tr(next?.name)} · {remaining} {tr("days remaining · Due")} {formatHarptosDate(due)}</p>}
      {!due && requirement && <p className="mb-2 text-xs text-amber-300">{tr(requirement)}</p>}
      {!due && next && <CrewNotice cap={cap} required={required} reason={reason}/>}
      <LevelActions refund={cancellation(city,construction?[construction]:[],"palisade")} key={level} id="palisade" name="Palisade" level={levels[level]} started={!!due}
        canStart={!due && !reason && !requirement} cost={cost} days={next?.days} stepName={next?.name}
        cantAfford={cantAfford} onAction={onAction} />
    </div>
  );
}

function PalisadePositionEditor({
  mapX,
  mapY,
  onAction,
}: {
  mapX: number;
  mapY: number;
  onAction: (url: string, body: object) => Promise<void>;
}) {
  const tr = useTranslation();
  const [x, setX] = useState(mapX);
  const [y, setY] = useState(mapY);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    await onAction("/api/admin/buildings", {
      buildingId: "palisade",
      action: "reposition",
      mapX: x,
      mapY: y,
    });
    setSaving(false);
  }

  return (
    <section>
      <h3>{tr("Map Position")}</h3>
        <div className="mt-2 space-y-2">
          <div className="flex gap-2 items-end flex-wrap">
            <NumInput label={"X px"} value={x} min={0} max={99999} onChange={setX} />
            <NumInput label={"Y px"} value={y} min={0} max={99999} onChange={setY} />
            <button
              onClick={save}
              disabled={saving}
              className="rounded bg-amber-700 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-600 transition disabled:opacity-40"
            >
              {saving ? "…" : tr("Save")}
            </button>
          </div>
        </div>
    </section>
  );
}

function BuildingCard({
  sprites,
  building,
  city,
  buildings,
  onAction,
}: {
  sprites: string[];
  building: BuildingWithNpcs;
  city: City;
  buildings: BuildingWithNpcs[];
  onAction: (url: string, body: object) => Promise<void>;
}) {
  const tr = useTranslation();
  const bp = BUILDING_BLUEPRINTS[building.id];
  const currentLevel = building.level as Level;
  const nextLevel = nextBuildingLevel(building.id, currentLevel);
  const prevLevel = building.id==="settlers_camp"?null:PREV_LEVEL[currentLevel];
  const upWarning = nextLevel ? missingSpriteWarning(building.id, nextLevel, sprites) : "";
  const downWarning = prevLevel ? missingSpriteWarning(building.id, prevLevel, sprites) : "";
  const baseCost = nextLevel?bp[currentLevel].upgradeCost:null;

  const guild = buildings.find(b => b.id === "builders_guild");
  const requirement = nextLevel && !building.upgradeEndDate
    ? guildRequirement(building.id, tierOf(nextLevel), tierOf(guild?.level)) : null;
  const downgradeBlocked = building.id === "builders_guild" && prevLevel && !building.upgradeEndDate
    && guildDowngradeBlocked(prevLevel, buildings, city.palisadeLevel);
  const cost = baseCost;
  const quest = building.upgradeQuest as UpgradeQuest | null;
  const questBlocked = !!quest && quest.status !== "completed";

  // Construction state
  const underConstruction = !!building.upgradeEndDate;
  const required = buildingCrew(building.id,tierOf(nextLevel??undefined));
  const cap = constructionCapacity(city,buildings,readLand(city.plotState));
  const reason = nextLevel && checkConstruction(cap,required,building.id!=="residential");
  const daysRemaining = underConstruction
    ? Math.max(0, Math.round((new Date(building.upgradeEndDate!).getTime() - new Date(city.currentDate).getTime()) / 86400000))
    : null;
  const baseDays = nextLevel ? bp[currentLevel].upgradeDays : 0;
  const daysIfStarted = nextLevel ? baseDays : 0;

  const canUpgrade = !requirement && !!nextLevel && !!cost && city.gold >= cost.gold && city.materials >= cost.materials && !questBlocked && !reason && !underConstruction;
  const cantAfford = !!nextLevel && !!cost && (city.gold < cost.gold || city.materials < cost.materials);
  const crew = dailyCrewTotals(building, bp[currentLevel], city.materials);
  const nextStats = nextLevel ? bp[nextLevel] : null;

  return (
    <div>
      {/* Header */}
      <div className="mb-3 flex items-start justify-between">
        <div>

          <div className="mt-0.5">
            <span className={`rounded px-2 py-0.5 text-xs font-semibold ${LEVEL_BADGE[currentLevel]}`}>
              {tr(building.id==="settlers_camp"?"Temporary shelter":LEVEL_LABEL[currentLevel])}
            </span>
          </div>
        </div>
        {/* Current production */}
        {(() => {
          if (isBuildingClosed(building)) return (
            <div className="text-right text-xs text-stone-400">
              {tr("Closed · No staff on duty")}
              {building.id === "pinchwit_farm" && building.foodPerDay < 0 && <div>{building.foodPerDay} {tr("food/day (feed)")}</div>}
            </div>
          );
          const { output, gold, food, materials, wages, materialsUsed } = crew;
          const hasWorkerProd = bp[currentLevel].workersMax > 0;
          return (
            <div className="text-right text-xs text-stone-500 space-y-0.5">
              {building.goldPerDay !== 0 && <div className={building.goldPerDay > 0 ? "text-amber-400" : "text-red-400"}>{building.goldPerDay > 0 ? "+" : ""}{building.goldPerDay} {tr("gold/day")}</div>}
              {building.matsPerDay !== 0 && <div className={building.matsPerDay > 0 ? "text-sky-400" : "text-red-400"}>{building.matsPerDay > 0 ? "+" : ""}{building.matsPerDay} {tr("mats/day")}</div>}
              {building.foodPerDay !== 0 && <div className={building.foodPerDay > 0 ? "text-orange-400" : "text-red-400"}>{building.foodPerDay > 0 ? "+" : ""}{building.foodPerDay} {tr("food/day")}</div>}
              {hasWorkerProd && output > 0 && (
                <>
                  {gold > 0 && <div className="text-amber-400">+{gold.toFixed(1)} {tr("gold/day (crew)")}</div>}
                  {materialsUsed > 0 && <div className="text-red-400">−{materialsUsed.toFixed(1)} {tr("mats/day")}</div>}
                  {crew.supplied < 1 && <div className="text-amber-400">{tr("Insufficient materials")}</div>}
                  {food > 0 && <div className="text-orange-400">+{food.toFixed(1)} {tr("food/day (")}{building.workers}{tr("w)")}</div>}
                  {materials > 0 && <div className="text-sky-400">+{materials.toFixed(1)} {tr("mats/day (")}{building.workers}{tr("w)")}</div>}
                  <div className="text-red-400/70">−{wages.toFixed(1)} {tr("gold wages")}</div>
                </>
              )}
              {hasWorkerProd && output === 0 && (
                <div className="text-stone-600 italic">{tr("No workers assigned")}</div>
              )}
              {building.id === "temple" && bp[currentLevel].moraleBonus ? <div>{tr(templeService(currentLevel,bp[currentLevel].moraleBonus!))}</div> : building.id === "settlers_camp" ? <div>{tr(campEffect(currentLevel))}</div> : building.goldPerDay === 0 && building.matsPerDay === 0 && building.foodPerDay === 0 && !hasWorkerProd && (
                <div className="italic">{tr("No production")}</div>
              )}
            </div>
          );
        })()}
      </div>

      {/* Next level preview */}
      {nextLevel && nextStats && (
        <div className="mb-3 rounded-lg bg-stone-800/50 p-2 text-xs text-stone-400">
          <span className="font-semibold text-stone-300">{tr(LEVEL_LABEL[nextLevel])}:</span>{" "}
          {nextStats.goldPerDay > 0 && <span className="text-amber-400/80">+{nextStats.goldPerDay}{tr("g/day")} </span>}
          {nextStats.matsPerDay > 0 && <span className="text-sky-400/80">+{nextStats.matsPerDay}{tr("m/day")} </span>}
          {nextStats.foodPerDay > 0 && <span className="text-orange-400/80">+{nextStats.foodPerDay} {tr("food/day")} </span>}
          {nextStats.materialCostPerWorker && <span>−{nextStats.materialCostPerWorker} {tr("mats/worker · Crafting ·")} </span>}
          {nextStats.workersMax > 0 && <span className="text-stone-400">{tr("up to")} {nextStats.workersMax} {tr("workers (")}{nextStats.goldPerWorker ? tr.format("+{0} gold", nextStats.goldPerWorker) : nextStats.foodPerWorker > 0 ? tr.format("+{0} food", nextStats.foodPerWorker) : tr.format("+{0} mats", nextStats.matsPerWorker)}{tr("/worker, −")}{nextStats.wagePerWorker}{tr("g wage)")}</span>}
          {building.id === "temple" ? <span>{tr(templeService(nextLevel,nextStats.moraleBonus??0))}</span> : building.id === "settlers_camp" ? <span>{tr(campEffect(nextLevel))}</span> : nextStats.workersMax === 0 && nextStats.goldPerDay === 0 && nextStats.matsPerDay === 0 && nextStats.foodPerDay === 0 && <span className="italic text-stone-500">{tr("No production")}</span>}
        </div>
      )}

      {/* Quest requirement */}
      {quest && (
        <div className={`mb-3 rounded-lg px-3 py-2 text-xs flex items-start gap-2 ${
          quest.status === "completed"
            ? "bg-green-950/40 border border-green-900/40"
            : "bg-amber-950/40 border border-amber-900/40"
        }`}>
          <span className={`mt-0.5 shrink-0 ${quest.status === "completed" ? "text-green-500" : "text-amber-600"}`}>
            {quest.status === "completed"
              ? <CheckCircle2 size={12} />
              : <Lock size={12} />
            }
          </span>
          <div>
            <span className={`font-semibold ${quest.status === "completed" ? "text-green-400" : "text-amber-500"}`}>
              {quest.status === "completed" ? tr("Quest fulfilled — ") : tr("Quest required — ")}
            </span>
            <span className={quest.status === "completed" ? "text-green-600" : "text-amber-700"}>
              {tr.quest(quest.title)}
            </span>
          </div>
        </div>
      )}

      {/* Under-construction banner */}
      {underConstruction && (
        <div className="mb-3 rounded-lg px-3 py-2 text-xs bg-amber-950/30 border border-amber-900/50 flex items-start gap-2">
          <Wrench size={12} className="mt-0.5 shrink-0 text-amber-500" />
          <div className="flex-1 min-w-0">
            <span className="font-semibold text-amber-400">{tr("Under Construction —")} </span>
            <span className="text-amber-700">
              {daysRemaining !== null && daysRemaining > 0
                ? tr.format("{0} day{1} remaining (due {2})", daysRemaining, daysRemaining !== 1 ? "s" : "", formatHarptosDate(building.upgradeEndDate!))
                : tr.format("Due {0} — advance time to complete", formatHarptosDate(building.upgradeEndDate!))
              }
            </span>
            {building.upgradeBuildersCount != null && building.upgradeBuildersCount > 0 && (
              <span className="text-stone-500 ml-1">· {building.upgradeBuildersCount} {tr.noun(building.upgradeBuildersCount, "builder")}</span>
            )}
          </div>
        </div>
      )}

      {nextLevel && !underConstruction && <CrewNotice cap={cap} required={required} reason={reason}/>}
      {cantAfford && !underConstruction && <p className="mb-2 text-sm text-amber-300">{tr.language==="pl"?"Brakuje złota lub materiałów.":"Insufficient gold or materials."}</p>}
      {/* Actions */}
      {requirement && <p className="mb-2 text-xs text-amber-300">{tr(requirement)}</p>}
      {downgradeBlocked && <p className="mb-2 text-xs text-stone-400">{tr("Downgrade blocked by other buildings.")}</p>}
      <LevelActions refund={cancellation(city,[building],building.id)} key={currentLevel} id={building.id} name={building.name} level={currentLevel}
        started={underConstruction} canStart={canUpgrade} cost={cost} days={daysIfStarted}
        cantAfford={cantAfford} downgradeBlocked={!!downgradeBlocked}
        upWarning={upWarning} downWarning={downWarning} onAction={onAction} />

      {building.id!=="settlers_camp"&&<div className="mt-5"><QuestLinkEditor key={building.upgradeQuestId} building={building} onAction={onAction} /></div>}

    </div>
  );
}

interface QuestOption {
  id: number;
  title: string;
  status: string;
}

function QuestLinkEditor({
  building,
  onAction,
}: {
  building: BuildingWithNpcs;
  onAction: (url: string, body: object) => Promise<void>;
}) {
  const tr = useTranslation();
  const [questError,setQuestError]=useState(false);
  const [quests, setQuests] = useState<QuestOption[]>(building.upgradeQuest ? [building.upgradeQuest] : []);
  const [selected, setSelected] = useState<string>(String(building.upgradeQuestId ?? ""));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/quests")
      .then((r) => r.json())
      .then((d) => {if(d.quests) setQuests(d.quests)})
      .catch(()=>setQuestError(true));
  }, []);

  async function save() {
    setSaving(true);
    await onAction("/api/admin/buildings", {
      buildingId: building.id,
      action: "link_quest",
      questId: selected ? parseInt(selected) : null,
    });
    setSaving(false);
  }

  return (
    <section>
      <h3>{tr("Upgrade Requirement")}</h3>
        {questError && <p role="alert">{tr.language==="pl"?"Nie udało się pobrać zadań.":"Failed to load quests."}</p>}
        <div className="flex items-center gap-2">
          <select aria-label={tr("Upgrade Requirement")}
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            className="w-full rounded border border-stone-700/60 bg-stone-800/60 px-2 py-1.5 text-xs text-stone-100 focus:border-amber-600/60 focus:outline-none"
          >
            <option value="">{tr("— No requirement —")}</option>
            {quests.map((q) => (
              <option key={q.id} value={String(q.id)}>
                [{tr(q.status)}] {tr.quest(q.title)}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <button
              onClick={save}
              disabled={saving || selected===String(building.upgradeQuestId??"")}
              className="rounded bg-amber-700 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-600 transition disabled:opacity-40"
            >
              {saving ? "…" : tr("Save")}
            </button>

          </div>
        </div>
    </section>
  );
}

function ResourceEditor({
  building,
  onAction,
}: {
  building: BuildingWithNpcs;
  onAction: (url: string, body: object) => Promise<void>;
}) {
  const tr = useTranslation();
  const bp = BUILDING_BLUEPRINTS[building.id];
  const currentLevel = building.level as Level;
  const bpStats = bp?.[currentLevel];
  const hasWorkers = (bpStats?.workersMax ?? 0) > 0;

  const [gold, setGold] = useState(building.goldPerDay);
  const [mats, setMats] = useState(building.matsPerDay);
  const [food, setFood] = useState(building.foodPerDay);
  const [wage, setWage] = useState(building.wagePerWorker ?? bpStats?.wagePerWorker ?? 0);
  const [foodW, setFoodW] = useState(building.foodPerWorker ?? bpStats?.foodPerWorker ?? 0);
  const [matsW, setMatsW] = useState(building.matsPerWorker ?? bpStats?.matsPerWorker ?? 0);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    await onAction("/api/admin/buildings", {
      buildingId: building.id,
      action: "edit_resources",
      goldPerDay: gold,
      matsPerDay: mats,
      foodPerDay: food,
      ...(hasWorkers ? { wagePerWorker: wage, foodPerWorker: foodW, matsPerWorker: matsW } : {}),
    });
    setSaving(false);
  }

  return (
    <section>
      <h3>{tr("Resource Production")}</h3>
        <div className="mt-2 space-y-3">
          <div>
            <p className="mb-1.5 text-xs font-medium text-stone-600">{tr("Flat rates (per day)")}</p>
            <p className="mb-1.5 text-xs text-stone-500">{tr("Positive = produces, negative = consumes. Decimals allowed.")}</p>
            <div className="flex gap-2 items-end flex-wrap">
              <RealInput label={tr("Gold/day")} value={gold} onChange={setGold} />
              <RealInput label={tr("Mats/day")} value={mats} onChange={setMats} />
              <RealInput label={tr("Food/day")} value={food} onChange={setFood} />
            </div>
          </div>

          {hasWorkers && (
            <div>
              <p className="mb-1.5 text-xs font-medium text-stone-600">{tr("Per-worker rates (per worker per day)")}</p>
              {bpStats && (
                <p className="mb-1.5 text-xs text-stone-500">
                  {tr("Blueprint defaults: wage")} {bpStats.wagePerWorker}{tr(", food")} {bpStats.foodPerWorker}{tr(", mats")} {bpStats.matsPerWorker}
                </p>
              )}
              <div className="flex gap-2 items-end flex-wrap">
                <RealInput label={tr("Base wage (gold)")} value={wage} onChange={setWage} />
                <RealInput label={tr("Food/worker")} value={foodW} onChange={setFoodW} />
                <RealInput label={tr("Mats/worker")} value={matsW} onChange={setMatsW} />
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={save}
              disabled={saving}
              className="rounded bg-amber-700 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-600 transition disabled:opacity-40"
            >
              {saving ? "…" : tr("Save")}
            </button>

          </div>
        </div>
    </section>
  );
}

function DescriptionEditor({
  building,
  onAction,
}: {
  building: BuildingWithNpcs;
  onAction: (url: string, body: object) => Promise<void>;
}) {
  const tr = useTranslation();
  const [value, setValue] = useState(building.description ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    await onAction("/api/admin/buildings", {
      buildingId: building.id,
      action: "edit_description",
      description: value,
    });
    setSaving(false);
  }

  return (
    <section>
      <h3>{tr("Description")}</h3>
        <div className="mt-2 space-y-2">
          <textarea aria-label={tr("Description")}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            rows={7}
            placeholder={tr("Building description…")}
            className="w-full rounded border border-stone-700/60 bg-stone-800/60 px-2 py-1.5 text-xs text-stone-100 placeholder-stone-600 focus:outline-none focus:border-amber-600/60 resize-none"
          />
          <div className="flex gap-2">
            <button
              onClick={save}
              disabled={saving}
              className="rounded bg-amber-700 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-600 transition disabled:opacity-40"
            >
              {saving ? "…" : tr("Save")}
            </button>

          </div>
        </div>
    </section>
  );
}

function MapPositionEditor({
  building,
  onAction,
}: {
  building: BuildingWithNpcs;
  onAction: (url: string, body: object) => Promise<void>;
}) {
  const tr = useTranslation();
  const [x, setX] = useState(building.mapX);
  const [y, setY] = useState(building.mapY);
  const [w, setW] = useState(building.spriteSize);
  const [h, setH] = useState(building.spriteHeight ?? 0);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    await onAction("/api/admin/buildings", {
      buildingId: building.id,
      action: "reposition",
      mapX: x,
      mapY: y,
      spriteSize: w,
      spriteHeight: h,
    });
    setSaving(false);
  }

  return (
    <section>
      <h3>{tr("Map Position")}</h3>
        <div className="mt-2 space-y-2">
          <div className="flex gap-2 items-end flex-wrap">
            <NumInput label={"X px"} value={x} min={0} max={99999} onChange={setX} />
            <NumInput label={"Y px"} value={y} min={0} max={99999} onChange={setY} />
            <NumInput label={tr("W px")} value={w} min={1} max={9999} onChange={setW} />
            <NumInput label={tr("H px (0=sq)")} value={h} min={0} max={9999} onChange={setH} />
            <button
              onClick={save}
              disabled={saving}
              className="rounded bg-amber-700 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-600 transition disabled:opacity-40"
            >
              {saving ? "…" : tr("Save")}
            </button>
          </div>
        </div>
    </section>
  );
}

function NumInput({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const tr = useTranslation();
  return (
    <label className="flex flex-col gap-0.5">
      <span className="text-xs font-medium text-stone-600">{tr(label)}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-16 rounded border border-stone-700/60 bg-stone-800/60 px-2 py-1 text-xs text-stone-100 tabular-nums focus:outline-none focus:border-amber-600/60"
      />
    </label>
  );
}

function RealInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  const tr = useTranslation();
  return (
    <label className="flex flex-col gap-0.5">
      <span className="text-xs font-medium text-stone-600">{tr(label)}</span>
      <input
        type="number"
        step="0.5"
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        className="w-20 rounded border border-stone-700/60 bg-stone-800/60 px-2 py-1 text-xs text-stone-100 tabular-nums focus:outline-none focus:border-amber-600/60"
      />
    </label>
  );
}

import {cancelWarning,cancellation} from "@/lib/project-actions";
function LevelActions({ refund,
  id, name, level, started, canStart, cantAfford, cost, days, stepName,
  downgradeBlocked, upWarning, downWarning, onAction,
}: {
  id: string;
  name: string;
  level: Level;
  refund: ReturnType<typeof cancellation>;
  started: boolean;
  canStart: boolean;
  cantAfford: boolean;
  cost?: LevelStats["upgradeCost"];
  days?: number;
  stepName?: string;
  downgradeBlocked?: boolean;
  upWarning?: string;
  downWarning?: string;
  onAction: BuildingManagerProps["onAction"];
}) {
  const tr = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const next = nextBuildingLevel(id, level);
  const prev = id==="settlers_camp"?null:PREV_LEVEL[level];
  const act = (action: string, extra = {}) =>
    onAction("/api/admin/buildings", { buildingId: id, action, ...extra });
  function upgrade(payment: "pay" | "skip" | "paid") {
    dialog.current?.close();
    act("instant_upgrade", { expectedLevel: level, payment, expectedCost: payment === "pay" ? cost : undefined });
  }
  const button = "flex-1 rounded-lg border px-2 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
  const danger = button + " border-red-900/60 text-red-400 hover:border-red-700";
  return (
    <div className="space-y-2 text-xs">
      {!started && next && cost && (
        <button type="button" disabled={!canStart || cantAfford}
          className="flex w-full flex-wrap items-center justify-center gap-x-2 rounded-lg bg-amber-700 px-2 py-2 font-semibold text-amber-50 hover:bg-amber-600 disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-400"
          onClick={() => {
            if (!upWarning || confirm(tr(upWarning) + "\n\n" + tr("Start construction anyway?"))) act("upgrade");
          }}>
          <span>{tr("Start upgrade")}{stepName && ` · ${tr(stepName)}`}</span>
          <span className="font-normal tabular-nums">{cost.gold}{tr("g ·")} {cost.materials}{tr("m ·")} {days}{tr("d")}</span>
        </button>
      )}
      <div className="flex gap-2">
        {next && !refund?.clearing && <button type="button" className={button + " border-amber-700/60 text-amber-300 hover:bg-amber-900/30"}
          onClick={() => dialog.current?.showModal()}>
          {started ? tr("Finish now") : tr("Instant upgrade")}
        </button>}
        {started ? (
          <button type="button" className={danger} onClick={() => {
            if (refund && confirm(cancelWarning(refund,tr.language==="pl"))) act("cancel_upgrade",{expectedDue:refund.due});
          }}>{tr("Cancel construction")}</button>
        ) : prev && (
          <button type="button" className={danger} disabled={downgradeBlocked} onClick={() => {
            if (confirm([tr.format("Downgrade {0} to {1}?", tr(name), tr(LEVEL_LABEL[prev])), tr("Workers who lose their slots will be unassigned automatically."), tr(downWarning)].filter(Boolean).join("\n\n"))) act("downgrade");
          }}>{tr("Downgrade")}</button>
        )}
      </div>
      {next && (
        <dialog ref={dialog} aria-label={tr("Instant upgrade")}
          className="m-auto w-96 max-w-[calc(100vw-2rem)] space-y-4 rounded-xl border border-stone-700 bg-stone-900 p-5 text-sm text-stone-200 shadow-xl backdrop:bg-black/70">
          <h3 className="text-base font-semibold">{tr(name)} → {tr(LEVEL_LABEL[next])}</h3>
          <p className="text-stone-300">{started
            ? tr("Finish construction now? The city has already paid for this project.")
            : tr("Upgrade immediately, bypassing Guild and quest requirements. Should the city pay for this upgrade?")}</p>
          {upWarning && <p className="rounded-lg border border-amber-800/60 bg-amber-950/40 p-3 text-xs text-amber-200">{tr(upWarning)}</p>}
          {!started && cost && (
            <p className="font-medium"><ResourceIcon resource="gold"/> {cost.gold} {tr("gold ·")} <ResourceIcon resource="materials"/> {cost.materials} {tr("materials")}
              {cantAfford && <span className="block text-xs text-red-300">{tr("Insufficient resources")}</span>}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="px-2 py-2 text-xs text-stone-300 hover:text-white" onClick={() => dialog.current?.close()}>{tr("Cancel")}</button>
            {!started && <button type="button" className={button + " border-stone-600 hover:bg-stone-800"} onClick={() => upgrade("skip")}>{tr("Skip costs")}</button>}
            <button type="button" className={button + " border-amber-700 bg-amber-700 text-white hover:bg-amber-600"}
              disabled={!started && (cantAfford || !cost)} onClick={() => upgrade(started ? "paid" : "pay")}>
              {started ? tr("Finish now") : tr("Pay costs")}
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
