"use client";
import { missingSpriteWarning } from "@/lib/building-sprites";
import { PALISADE_PROJECT } from "@/lib/gates";

import { guildDowngradeBlocked, guildRequirement, levels, tierOf } from "@/lib/guild";
import { dailyCrewTotals, daysBetween } from "@/lib/resources";

import { useEffect, useRef, useState } from "react";
import { Lock, CheckCircle2, Wrench } from "lucide-react";
import type { BuildingWithNpcs, UpgradeQuest } from "@/lib/types";
import type { City } from "@/lib/schema";
import {
  BUILDING_BLUEPRINTS, campEffect, isBuildingClosed,
  NEXT_LEVEL,
  PREV_LEVEL,
  LEVEL_LABEL,
  PALISADE_UPGRADES, palisadeBonus, palisadeUpgrade,
  computeUpgradeCost,
  computeUpgradeDays,
  type Level,
  type LevelStats,
} from "@/lib/game-data";
import { formatHarptosDate } from "@/lib/harptos";

const LEVEL_BADGE: Record<Level, string> = {
  ruined:  "bg-red-900/50 text-red-400",
  level_1: "bg-stone-700/60 text-stone-300",
  level_2: "bg-amber-800/60 text-amber-300",
  level_3: "bg-amber-600/60 text-amber-200",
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
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const filtered = buildings.filter(b => b.id !== PALISADE_PROJECT && b.name.toLowerCase().includes(query));
  const guild = buildings.find(b => b.id === "builders_guild");
  const builders = guild && guild.level !== "ruined" && !guild.upgradeEndDate && !JSON.parse(city.hiddenBuildings).includes(guild.id)
    ? guild.effectiveWorkers ?? guild.workers : 0;

  return (
    <div className="space-y-4">
      {/* Search */}
      <input
        type="text"
        placeholder="Search buildings…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full max-w-xs rounded-lg border border-stone-700/60 bg-stone-800/60 px-3 py-2 text-sm text-stone-100 placeholder-stone-600 focus:border-amber-600/60 focus:outline-none"
      />

      {"palisade".includes(query) && <PalisadeCard gateGuards={gateGuards} guildTier={tierOf(guild?.level)}
        builders={builders} construction={buildings.find(b => b.upgradeEndDate)} city={city} onAction={onAction} />}

      {/* Buildings */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filtered.map((b) => (
          <BuildingCard
            key={b.id}
            sprites={sprites}
            building={b}
            city={city}
            buildings={buildings}
            onAction={onAction}
          />
        ))}
        {filtered.length === 0 && !"palisade".includes(query) && (
          <p className="col-span-full py-8 text-center text-sm italic text-stone-600">
            No buildings match &ldquo;{search}&rdquo;.
          </p>
        )}
      </div>
    </div>
  );
}

function PalisadeCard({
  builders, construction,
  gateGuards,
  guildTier,
  city,
  onAction,
}: {
  builders: number;
  construction?: BuildingWithNpcs;
  gateGuards: number;
  guildTier: number;
  city: City;
  onAction: (url: string, body: object) => Promise<void>;
}) {
  const level = city.palisadeLevel;
  const upgradeLabel = level ? `Level ${level} · ${PALISADE_UPGRADES[level - 1].name}` : "Ruined";
  const next = palisadeUpgrade(level, builders);
  const due = construction?.id === PALISADE_PROJECT ? construction.upgradeEndDate : null;
  const remaining = due ? daysBetween(city.currentDate, due) : 0;
  const cost = next?.cost;
  const requirement = next ? guildRequirement("palisade", level + 1, guildTier) : null;
  const cantAfford = !!cost && (city.gold < cost.gold || city.materials < cost.materials);


  return (
    <div className="rounded-xl border border-stone-700/60 bg-stone-900/60 p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-bold text-stone-200">Palisade</span>
          <span className={`rounded px-2 py-0.5 text-xs font-semibold ${LEVEL_BADGE[levels[level]]}`}>
            {upgradeLabel}
          </span>
        </div>
        <span className="text-xs text-stone-500">{level >= 2 && `${gateGuards}/4 guards · `}Town safety +{palisadeBonus(level, gateGuards)} points</span>
      </div>

      {due && <p className="mb-2 text-sm text-amber-300">{next?.name} · {remaining} days remaining · Due {formatHarptosDate(due)}</p>}
      {!due && requirement && <p className="mb-2 text-xs text-amber-300">{requirement}</p>}
      {!due && construction && next && <p className="mb-2 text-xs text-amber-300">{construction.name} is already under construction.</p>}
      <LevelActions key={level} id="palisade" name="Palisade" level={levels[level]} started={!!due}
        canStart={!construction && !requirement} cost={cost} days={next?.days} stepName={next?.name}
        cantAfford={cantAfford} onAction={onAction} />
      <PalisadePositionEditor
        mapX={city.palisadeMapX}
        mapY={city.palisadeMapY}
        onAction={onAction}
      />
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
  const [open, setOpen] = useState(false);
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
    <div className="mt-3 border-t border-stone-800/60 pt-3">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-stone-600 hover:text-stone-400 transition"
      >
        <span>{open ? "▾" : "▸"}</span> Map Position
      </button>

      {open && (
        <div className="mt-2 space-y-2">
          <div className="flex gap-2 items-end flex-wrap">
            <NumInput label="X px" value={x} min={0} max={99999} onChange={setX} />
            <NumInput label="Y px" value={y} min={0} max={99999} onChange={setY} />
            <button
              onClick={save}
              disabled={saving}
              className="rounded bg-amber-700 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-600 transition disabled:opacity-40"
            >
              {saving ? "…" : "Save"}
            </button>
          </div>
        </div>
      )}
    </div>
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
  const bp = BUILDING_BLUEPRINTS[building.id];
  const currentLevel = building.level as Level;
  const nextLevel = NEXT_LEVEL[currentLevel];
  const prevLevel = PREV_LEVEL[currentLevel];
  const upWarning = nextLevel ? missingSpriteWarning(building.id, nextLevel, sprites) : "";
  const downWarning = prevLevel ? missingSpriteWarning(building.id, prevLevel, sprites) : "";
  const baseCost = bp[currentLevel].upgradeCost;

  const guild = buildings.find(b => b.id === "builders_guild");
  const requirement = nextLevel && !building.upgradeEndDate
    ? guildRequirement(building.id, tierOf(nextLevel), tierOf(guild?.level)) : null;
  const downgradeBlocked = building.id === "builders_guild" && prevLevel && !building.upgradeEndDate
    && guildDowngradeBlocked(prevLevel, buildings, city.palisadeLevel);
  const buildersCount = building.id !== "builders_guild" && guild && guild.level !== "ruined"
    && !guild.upgradeEndDate && !(JSON.parse(city.hiddenBuildings) as string[]).includes(guild.id)
    ? guild.effectiveWorkers ?? guild.workers : 0;
  const cost = baseCost && building.id !== "builders_guild"
    ? computeUpgradeCost(baseCost, buildersCount)
    : baseCost;

  const quest = building.upgradeQuest as UpgradeQuest | null;
  const questBlocked = !!quest && quest.status !== "completed";

  // Construction state
  const underConstruction = !!building.upgradeEndDate;
  const isAnyUnderConstruction = buildings.some((b) => !!b.upgradeEndDate);
  const daysRemaining = underConstruction
    ? Math.max(0, Math.round((new Date(building.upgradeEndDate!).getTime() - new Date(city.currentDate).getTime()) / 86400000))
    : null;
  const baseDays = nextLevel ? bp[currentLevel].upgradeDays : 0;
  const daysIfStarted = nextLevel ? computeUpgradeDays(baseDays, buildersCount) : 0;

  const canUpgrade = !requirement && !!nextLevel && !!cost && city.gold >= cost.gold && city.materials >= cost.materials && !questBlocked && !isAnyUnderConstruction;
  const cantAfford = !!nextLevel && !!cost && (city.gold < cost.gold || city.materials < cost.materials);
  const crew = dailyCrewTotals(building, bp[currentLevel], city.materials);
  const nextStats = nextLevel ? bp[nextLevel] : null;

  return (
    <div className="rounded-xl border border-stone-700/50 bg-stone-900/50 p-4">
      {/* Header */}
      <div className="mb-3 flex items-start justify-between">
        <div>
          <span className="font-bold text-stone-200">{building.name}</span>
          <div className="mt-0.5">
            <span className={`rounded px-2 py-0.5 text-xs font-semibold ${LEVEL_BADGE[currentLevel]}`}>
              {LEVEL_LABEL[currentLevel]}
            </span>
          </div>
        </div>
        {/* Current production */}
        {(() => {
          if (isBuildingClosed(building)) return (
            <div className="text-right text-xs text-stone-400">
              Closed · No staff on duty
              {building.id === "pinchwit_farm" && building.foodPerDay < 0 && <div>{building.foodPerDay} food/day (feed)</div>}
            </div>
          );
          const { output, gold, food, materials, wages, materialsUsed } = crew;
          const hasWorkerProd = bp[currentLevel].workersMax > 0;
          return (
            <div className="text-right text-xs text-stone-500 space-y-0.5">
              {building.goldPerDay !== 0 && <div className={building.goldPerDay > 0 ? "text-amber-400" : "text-red-400"}>{building.goldPerDay > 0 ? "+" : ""}{building.goldPerDay} gold/day</div>}
              {building.matsPerDay !== 0 && <div className={building.matsPerDay > 0 ? "text-sky-400" : "text-red-400"}>{building.matsPerDay > 0 ? "+" : ""}{building.matsPerDay} mats/day</div>}
              {building.foodPerDay !== 0 && <div className={building.foodPerDay > 0 ? "text-orange-400" : "text-red-400"}>{building.foodPerDay > 0 ? "+" : ""}{building.foodPerDay} food/day</div>}
              {hasWorkerProd && output > 0 && (
                <>
                  {gold > 0 && <div className="text-amber-400">+{gold.toFixed(1)} gold/day (crew)</div>}
                  {materialsUsed > 0 && <div className="text-red-400">−{materialsUsed.toFixed(1)} mats/day</div>}
                  {crew.supplied < 1 && <div className="text-amber-400">Insufficient materials</div>}
                  {food > 0 && <div className="text-orange-400">+{food.toFixed(1)} food/day ({building.workers}w)</div>}
                  {materials > 0 && <div className="text-sky-400">+{materials.toFixed(1)} mats/day ({building.workers}w)</div>}
                  <div className="text-red-400/70">−{wages.toFixed(1)} gold wages</div>
                </>
              )}
              {hasWorkerProd && output === 0 && (
                <div className="text-stone-600 italic">No workers assigned</div>
              )}
              {building.id === "settlers_camp" ? <div>{campEffect(currentLevel)}</div> : building.goldPerDay === 0 && building.matsPerDay === 0 && building.foodPerDay === 0 && !hasWorkerProd && (
                <div className="italic">No production</div>
              )}
            </div>
          );
        })()}
      </div>

      {/* Next level preview */}
      {nextLevel && nextStats && (
        <div className="mb-3 rounded-lg bg-stone-800/50 p-2 text-xs text-stone-400">
          <span className="font-semibold text-stone-300">{LEVEL_LABEL[nextLevel]}:</span>{" "}
          {nextStats.goldPerDay > 0 && <span className="text-amber-400/80">+{nextStats.goldPerDay}g/day </span>}
          {nextStats.matsPerDay > 0 && <span className="text-sky-400/80">+{nextStats.matsPerDay}m/day </span>}
          {nextStats.foodPerDay > 0 && <span className="text-orange-400/80">+{nextStats.foodPerDay} food/day </span>}
          {nextStats.materialCostPerWorker && <span>−{nextStats.materialCostPerWorker} mats/worker · Crafting · </span>}
          {nextStats.workersMax > 0 && <span className="text-stone-400">up to {nextStats.workersMax} workers ({nextStats.goldPerWorker ? `+${nextStats.goldPerWorker} gold` : nextStats.foodPerWorker > 0 ? `+${nextStats.foodPerWorker} food` : `+${nextStats.matsPerWorker} mats`}/worker, −{nextStats.wagePerWorker}g wage)</span>}
          {building.id === "settlers_camp" ? <span>{campEffect(nextLevel)}</span> : nextStats.workersMax === 0 && nextStats.goldPerDay === 0 && nextStats.matsPerDay === 0 && nextStats.foodPerDay === 0 && <span className="italic text-stone-500">No production</span>}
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
              {quest.status === "completed" ? "Quest fulfilled — " : "Quest required — "}
            </span>
            <span className={quest.status === "completed" ? "text-green-600" : "text-amber-700"}>
              {quest.title}
            </span>
          </div>
        </div>
      )}

      {/* Under-construction banner */}
      {underConstruction && (
        <div className="mb-3 rounded-lg px-3 py-2 text-xs bg-amber-950/30 border border-amber-900/50 flex items-start gap-2">
          <Wrench size={12} className="mt-0.5 shrink-0 text-amber-500" />
          <div className="flex-1 min-w-0">
            <span className="font-semibold text-amber-400">Under Construction — </span>
            <span className="text-amber-700">
              {daysRemaining !== null && daysRemaining > 0
                ? `${daysRemaining} day${daysRemaining !== 1 ? "s" : ""} remaining (due ${formatHarptosDate(building.upgradeEndDate!)})`
                : `Due ${formatHarptosDate(building.upgradeEndDate!)} — advance time to complete`
              }
            </span>
            {building.upgradeBuildersCount != null && building.upgradeBuildersCount > 0 && (
              <span className="text-stone-500 ml-1">· {building.upgradeBuildersCount} builder{building.upgradeBuildersCount !== 1 ? "s" : ""}</span>
            )}
          </div>
        </div>
      )}

      <QuestLinkEditor key={building.upgradeQuestId} building={building} onAction={onAction} />

      {/* Actions */}
      {requirement && <p className="mb-2 text-xs text-amber-300">{requirement}</p>}
      {downgradeBlocked && <p className="mb-2 text-xs text-stone-400">Downgrade blocked by other buildings.</p>}
      <LevelActions key={currentLevel} id={building.id} name={building.name} level={currentLevel}
        started={underConstruction} canStart={canUpgrade} cost={cost} days={daysIfStarted}
        cantAfford={cantAfford} downgradeBlocked={!!downgradeBlocked}
        upWarning={upWarning} downWarning={downWarning} onAction={onAction} />

      {/* Worker assignment for worker-based buildings */}
      {bp[currentLevel].workersMax > 0 && (
        <WorkerEditor key={building.workers} building={building} stats={bp[currentLevel]} crew={crew} onAction={onAction} />
      )}

      <ResourceEditor building={building} onAction={onAction} />
      <DescriptionEditor building={building} onAction={onAction} />
      <MapPositionEditor building={building} onAction={onAction} />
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
  const [open, setOpen] = useState(false);
  const [quests, setQuests] = useState<QuestOption[]>([]);
  const [selected, setSelected] = useState<string>(String(building.upgradeQuestId ?? ""));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    fetch("/api/quests")
      .then((r) => r.json())
      .then((d) => setQuests(d.quests ?? []));
  }, [open]);

  async function save() {
    setSaving(true);
    await onAction("/api/admin/buildings", {
      buildingId: building.id,
      action: "link_quest",
      questId: selected ? parseInt(selected) : null,
    });
    setSaving(false);
    setOpen(false);
  }

  const currentQuest = building.upgradeQuest as { id: number; title: string; status: string } | null;

  return (
    <div className="mb-3">
      <button
        onClick={() => {
          if (!open) setSelected(String(building.upgradeQuestId ?? ""));
          setOpen(!open);
        }}
        className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-stone-600 hover:text-stone-400 transition"
      >
        <span>{open ? "▾" : "▸"}</span>
        Upgrade Requirement
        {currentQuest && (
          <span className={`ml-2 rounded px-1.5 py-0.5 text-[9px] font-semibold ${
            currentQuest.status === "completed" ? "bg-green-900/50 text-green-400" : "bg-amber-900/50 text-amber-500"
          }`}>
            {currentQuest.title}
          </span>
        )}
      </button>

      {open && (
        <div className="mt-2 space-y-2">
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            className="w-full rounded border border-stone-700/60 bg-stone-800/60 px-2 py-1.5 text-xs text-stone-100 focus:border-amber-600/60 focus:outline-none"
          >
            <option value="">— No requirement —</option>
            {quests.map((q) => (
              <option key={q.id} value={String(q.id)}>
                [{q.status}] {q.title}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <button
              onClick={save}
              disabled={saving}
              className="rounded bg-amber-700 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-600 transition disabled:opacity-40"
            >
              {saving ? "…" : "Save"}
            </button>
            <button
              onClick={() => setOpen(false)}
              className="rounded border border-stone-700 px-3 py-1.5 text-xs text-stone-400 hover:text-stone-200 transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function WorkerEditor({
  crew,
  building,
  stats,
  onAction,
}: {
  building: BuildingWithNpcs;
  stats: LevelStats;
  crew: ReturnType<typeof dailyCrewTotals>;
  onAction: (url: string, body: object) => Promise<void>;
}) {
  const [workers, setWorkers] = useState(building.workers);
  const [saving, setSaving] = useState(false);

  async function save(n: number) {
    const clamped = Math.max(0, Math.min(stats.workersMax, n));
    setWorkers(clamped);
    setSaving(true);
    await onAction("/api/admin/buildings", { buildingId: building.id, action: "set_workers", workers: clamped });
    setSaving(false);
  }

  const { output, gold, food, materials, wages, materialsUsed } = crew;
  const dailyProd = output > 0 || wages > 0
    ? [
        gold > 0 && `+${gold.toFixed(1)} gold/day`,
        food > 0 && `+${food.toFixed(1)} food/day`,
        materials > 0 && `+${materials.toFixed(1)} mats/day`,
        materialsUsed > 0 && `−${materialsUsed.toFixed(1)} mats/day`,
        wages > 0 && `-${wages.toFixed(1)} gold/day wages`,
      ].filter(Boolean).join(", ")
    : "No production";

  return (
    <div className="mt-3 border-t border-stone-800/60 pt-3">
      <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-stone-500">Workers</p>
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => save(workers - 1)}
            disabled={workers === 0 || saving}
            className="rounded border border-stone-700 px-1.5 py-0.5 text-xs text-stone-400 hover:text-stone-200 hover:border-stone-500 transition disabled:opacity-30"
          >−</button>
          <span className="w-16 text-center text-sm font-bold text-stone-200 tabular-nums">
            {workers} / {stats.workersMax}
          </span>
          <button
            type="button"
            onClick={() => save(workers + 1)}
            disabled={workers >= stats.workersMax || saving}
            className="rounded border border-stone-700 px-1.5 py-0.5 text-xs text-stone-400 hover:text-stone-200 hover:border-stone-500 transition disabled:opacity-30"
          >+</button>
        </div>
        <span className="text-xs text-stone-500">{saving ? "Saving…" : dailyProd}</span>
      </div>
    </div>
  );
}

function ResourceEditor({
  building,
  onAction,
}: {
  building: BuildingWithNpcs;
  onAction: (url: string, body: object) => Promise<void>;
}) {
  const bp = BUILDING_BLUEPRINTS[building.id];
  const currentLevel = building.level as Level;
  const bpStats = bp?.[currentLevel];
  const hasWorkers = (bpStats?.workersMax ?? 0) > 0;

  const [open, setOpen] = useState(false);
  const [gold, setGold] = useState(building.goldPerDay);
  const [mats, setMats] = useState(building.matsPerDay);
  const [food, setFood] = useState(building.foodPerDay);
  const [wage, setWage] = useState(building.wagePerWorker ?? bpStats?.wagePerWorker ?? 0);
  const [foodW, setFoodW] = useState(building.foodPerWorker ?? bpStats?.foodPerWorker ?? 0);
  const [matsW, setMatsW] = useState(building.matsPerWorker ?? bpStats?.matsPerWorker ?? 0);
  const [saving, setSaving] = useState(false);

  function handleOpen() {
    setOpen((o) => !o);
    if (!open) {
      setGold(building.goldPerDay);
      setMats(building.matsPerDay);
      setFood(building.foodPerDay);
      setWage(building.wagePerWorker ?? bpStats?.wagePerWorker ?? 0);
      setFoodW(building.foodPerWorker ?? bpStats?.foodPerWorker ?? 0);
      setMatsW(building.matsPerWorker ?? bpStats?.matsPerWorker ?? 0);
    }
  }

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
    setOpen(false);
  }

  return (
    <div className="mt-3 border-t border-stone-800/60 pt-3">
      <button
        onClick={handleOpen}
        className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-stone-600 hover:text-stone-400 transition"
      >
        <span>{open ? "▾" : "▸"}</span> Resource Production
      </button>

      {open && (
        <div className="mt-2 space-y-3">
          <div>
            <p className="mb-1.5 text-[9px] font-bold uppercase tracking-widest text-stone-600">Flat rates (per day)</p>
            <p className="mb-1.5 text-[10px] text-stone-500">Positive = produces, negative = consumes. Decimals allowed.</p>
            <div className="flex gap-2 items-end flex-wrap">
              <RealInput label="Gold/day" value={gold} onChange={setGold} />
              <RealInput label="Mats/day" value={mats} onChange={setMats} />
              <RealInput label="Food/day" value={food} onChange={setFood} />
            </div>
          </div>

          {hasWorkers && (
            <div>
              <p className="mb-1.5 text-[9px] font-bold uppercase tracking-widest text-stone-600">Per-worker rates (per worker per day)</p>
              {bpStats && (
                <p className="mb-1.5 text-[10px] text-stone-500">
                  Blueprint defaults: wage {bpStats.wagePerWorker}, food {bpStats.foodPerWorker}, mats {bpStats.matsPerWorker}
                </p>
              )}
              <div className="flex gap-2 items-end flex-wrap">
                <RealInput label="Base wage (gold)" value={wage} onChange={setWage} />
                <RealInput label="Food/worker" value={foodW} onChange={setFoodW} />
                <RealInput label="Mats/worker" value={matsW} onChange={setMatsW} />
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={save}
              disabled={saving}
              className="rounded bg-amber-700 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-600 transition disabled:opacity-40"
            >
              {saving ? "…" : "Save"}
            </button>
            <button
              onClick={() => setOpen(false)}
              className="rounded border border-stone-700 px-3 py-1.5 text-xs text-stone-400 hover:text-stone-200 transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function DescriptionEditor({
  building,
  onAction,
}: {
  building: BuildingWithNpcs;
  onAction: (url: string, body: object) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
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
    setOpen(false);
  }

  return (
    <div className="mt-3 border-t border-stone-800/60 pt-3">
      <button
        onClick={() => { setOpen((o) => !o); if (!open) setValue(building.description ?? ""); }}
        className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-stone-600 hover:text-stone-400 transition"
      >
        <span>{open ? "▾" : "▸"}</span> Description
      </button>

      {open && (
        <div className="mt-2 space-y-2">
          <textarea
            value={value}
            onChange={(e) => setValue(e.target.value)}
            rows={3}
            placeholder="Building description…"
            className="w-full rounded border border-stone-700/60 bg-stone-800/60 px-2 py-1.5 text-xs text-stone-100 placeholder-stone-600 focus:outline-none focus:border-amber-600/60 resize-none"
          />
          <div className="flex gap-2">
            <button
              onClick={save}
              disabled={saving}
              className="rounded bg-amber-700 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-600 transition disabled:opacity-40"
            >
              {saving ? "…" : "Save"}
            </button>
            <button
              onClick={() => setOpen(false)}
              className="rounded border border-stone-700 px-3 py-1.5 text-xs text-stone-400 hover:text-stone-200 transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MapPositionEditor({
  building,
  onAction,
}: {
  building: BuildingWithNpcs;
  onAction: (url: string, body: object) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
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
    <div className="mt-3 border-t border-stone-800/60 pt-3">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-stone-600 hover:text-stone-400 transition"
      >
        <span>{open ? "▾" : "▸"}</span> Map Position
      </button>

      {open && (
        <div className="mt-2 space-y-2">
          <div className="flex gap-2 items-end flex-wrap">
            <NumInput label="X px" value={x} min={0} max={99999} onChange={setX} />
            <NumInput label="Y px" value={y} min={0} max={99999} onChange={setY} />
            <NumInput label="W px" value={w} min={1} max={9999} onChange={setW} />
            <NumInput label="H px (0=sq)" value={h} min={0} max={9999} onChange={setH} />
            <button
              onClick={save}
              disabled={saving}
              className="rounded bg-amber-700 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-600 transition disabled:opacity-40"
            >
              {saving ? "…" : "Save"}
            </button>
          </div>
        </div>
      )}
    </div>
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
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[9px] font-bold uppercase tracking-widest text-stone-600">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-16 rounded border border-stone-700/60 bg-stone-800/60 px-2 py-1 text-xs text-stone-100 tabular-nums focus:outline-none focus:border-amber-600/60"
      />
    </div>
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
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[9px] font-bold uppercase tracking-widest text-stone-600">{label}</span>
      <input
        type="number"
        step="0.5"
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        className="w-20 rounded border border-stone-700/60 bg-stone-800/60 px-2 py-1 text-xs text-stone-100 tabular-nums focus:outline-none focus:border-amber-600/60"
      />
    </div>
  );
}

function LevelActions({
  id, name, level, started, canStart, cantAfford, cost, days, stepName,
  downgradeBlocked, upWarning, downWarning, onAction,
}: {
  id: string;
  name: string;
  level: Level;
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
  const dialog = useRef<HTMLDialogElement>(null);
  const next = NEXT_LEVEL[level];
  const prev = PREV_LEVEL[level];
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
            if (!upWarning || confirm(`${upWarning}\n\nStart construction anyway?`)) act("upgrade");
          }}>
          <span>Start upgrade{stepName && ` · ${stepName}`}</span>
          <span className="font-normal tabular-nums">{cost.gold}g · {cost.materials}m · {days}d</span>
        </button>
      )}
      <div className="flex gap-2">
        {next && <button type="button" className={button + " border-amber-700/60 text-amber-300 hover:bg-amber-900/30"}
          onClick={() => dialog.current?.showModal()}>
          {started ? "Finish now" : "Instant upgrade"}
        </button>}
        {started ? (
          <button type="button" className={danger} onClick={() => {
            if (confirm(`Cancel construction of ${name}? Spent resources will be lost.`)) act("cancel_upgrade");
          }}>Cancel construction</button>
        ) : prev && (
          <button type="button" className={danger} disabled={downgradeBlocked} onClick={() => {
            if (confirm([`Downgrade ${name} to ${LEVEL_LABEL[prev]}?`, downWarning].filter(Boolean).join("\n\n"))) act("downgrade");
          }}>Downgrade</button>
        )}
      </div>
      {next && (
        <dialog ref={dialog} aria-label="Instant upgrade"
          className="m-auto w-96 max-w-[calc(100vw-2rem)] space-y-4 rounded-xl border border-stone-700 bg-stone-900 p-5 text-sm text-stone-200 shadow-xl backdrop:bg-black/70">
          <h3 className="text-base font-semibold">{name} → {LEVEL_LABEL[next]}</h3>
          <p className="text-stone-300">{started
            ? "Finish construction now? The city has already paid for this project."
            : "Upgrade immediately, bypassing Guild and quest requirements. Should the city pay for this upgrade?"}</p>
          {upWarning && <p className="rounded-lg border border-amber-800/60 bg-amber-950/40 p-3 text-xs text-amber-200">{upWarning}</p>}
          {!started && cost && (
            <p className="font-medium">{cost.gold} gold · {cost.materials} materials
              {cantAfford && <span className="block text-xs text-red-300">Insufficient resources</span>}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="px-2 py-2 text-xs text-stone-300 hover:text-white" onClick={() => dialog.current?.close()}>Cancel</button>
            {!started && <button type="button" className={button + " border-stone-600 hover:bg-stone-800"} onClick={() => upgrade("skip")}>Skip costs</button>}
            <button type="button" className={button + " border-amber-700 bg-amber-700 text-white hover:bg-amber-600"}
              disabled={!started && (cantAfford || !cost)} onClick={() => upgrade(started ? "paid" : "pay")}>
              {started ? "Finish now" : "Pay costs"}
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
