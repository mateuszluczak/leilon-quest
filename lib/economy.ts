import { storageLimit, storeBalance } from "./storage";
import { readLand, plots, plotLevel } from "@/lib/plots";
import { workplaces } from "./gates";
import { templeService, foodBudget, isWorker, TRAITS } from "./traits";
import type { Building, Citizen, City } from "./schema";
import { rebuilding, readGoals } from "./rebuilding";
import { producesResources, workplaceBlueprint, palisadeBonus, isBuildingClosed, townSafety, type Level } from "./game-data";
import { calculateDailyRates, cityConditions, type DailyRates } from "./resources";
import { canWork, holdsWorkerSlot, hasWorkingHealth, citizenTypeLabel } from "./names";
import { tradeForBuilding, tradeLevel, withWorkforce } from "./trades";

export type Resource = "gold" | "materials" | "food";
export type EconomyWorker = {
  id: number | null;
  name: string;
  notable: boolean;
  working: boolean;
  exhausted: boolean;
  reason: string | null;
  level: string | null;
  proficiency: number | null;
  strongerTrade: string | null;
  traits: string[];
};
export type EconomyBuilding = {
  id: string;
  name: string;
  level: string;
  category: "production" | "support";
  status: "active" | "closed" | "construction" | "ruined";
  production: Record<Resource, number>;
  wages: number;
  recordedWorkers: number;
  assignedWorkers: number;
  notableWorkers: number;
  capacity: number;
  vacancies: number;
  averageProficiency: number | null;
  trade: string | null;
  trained: number;
  attention: string[];
  workers: EconomyWorker[];
  candidates: EconomyWorker[];
  service: string | null;
  wagePerUnit: { resource: "food" | "materials"; gold: number } | null;
};
export type EconomySnapshot = {
  achievements: Record<string, string>;
  rebuilding: ReturnType<typeof rebuilding> | null;
  population: ReturnType<typeof populationSummary>;
  date: string;
  history?: import("./resource-history").ResourceHistory;
  stock: Record<Resource, number>;
  outlook: Record<10 | 30, Record<Resource, number>>;
  rates: DailyRates;
  foodGroups: ReturnType<typeof foodBudget>["groups"];
  professionsEnabled: boolean;
  morale: number;
  freeWorkers: number;
  buildings: EconomyBuilding[];
  otherActivity: Record<Resource, number>;
  rounding: Record<Resource, number>;
};
const resources: Resource[] = ["gold", "materials", "food"];
const zero = (): Record<Resource, number> => ({ gold: 0, materials: 0, food: 0 });
const round = (n: number) => Math.round(n * 10000) / 10000;

function populationSummary(living: Citizen[], active: Building[], total: number, present: number, concealed: string[]) {
  const sites = new Map(active.map(b => [b.id, b]));
  const pausedCounts = new Map<string, number>();
  const jobs = { working: 0, available: 0, paused: 0, injured: 0, away: 0, other: 0 };
  const races = new Map<string, number>();
  const genders = { female: 0, male: 0, unrevealed: 0, unknown: 0 };
  const ageBands = Array.from({ length: 10 }, (_, i) => ({
    label: i === 9 ? "90+" : `${i * 10}–${i * 10 + 9}`,
    count: 0,
  }));
  let children = 0, elders = 0, workingNotables = 0;
  for (const c of living) {
    const race = c.concealed ? "unrevealed" : c.race.trim().toLowerCase() || "unknown";
    races.set(race, (races.get(race) ?? 0) + 1);
    const gender = c.gender.trim().toLowerCase();
    genders[c.concealed ? "unrevealed" : gender === "female" || gender === "male" ? gender : "unknown"]++;
    if (!c.concealed && c.age >= 0) ageBands[Math.min(Math.floor(c.age / 10), ageBands.length - 1)].count++;
    const age = citizenTypeLabel({ ...c, role: "citizen" });
    if (age === "Child") children++;
    if (age === "Elder") elders++;

    const site = c.buildingId ? sites.get(c.buildingId) : undefined;
    // A notable's location does not override their age group in the census.
    if (age === "Child" || age === "Elder") jobs.other++;
    else if (c.away) jobs.away++;
    else if (c.status === "injured") jobs.injured++;
    else if (site && isWorker(c)) {
      if (site.level !== "ruined" && !site.upgradeEndDate) {
        jobs.working++;
        if (c.role === "notable") workingNotables++;
      } else {
        jobs.paused++;
        if (!concealed.includes(site.id)) pausedCounts.set(site.id, (pausedCounts.get(site.id) ?? 0) + 1);
      }
    } else if (canWork(c)) jobs.available++;
    else jobs.other++;
  }
  return {
    total, present, genders, ageBands, jobs, workingNotables, children, elders, adults: living.length - children - elders,
    pausedSites: active.filter(b => pausedCounts.has(b.id)).map(b => ({
      name: b.name, count: pausedCounts.get(b.id)!, reason: b.upgradeEndDate ? "under construction" : "in ruins",
    })),
    races: Array.from(races, ([race, count]) => ({ race, count }))
      .sort((a, b) => b.count - a.count || a.race.localeCompare(b.race)),
  };
}

export function buildEconomySnapshot(input: {
  city: City;
  buildings: Building[];
  citizens: Citizen[];
  isDm?: boolean;
  fallbackPopulation?: { healthy: number; injured: number };
}): EconomySnapshot {
  const { city, citizens } = input;
  const enabled = city.professionsEnabled === 1;
  const hidden = JSON.parse(city.hiddenBuildings) as string[];
  const concealed = JSON.parse(city.concealedBuildings) as string[];
  const active = withWorkforce(workplaces(input.buildings, city.palisadeLevel, city.plotState).filter((b) => !hidden.includes(b.id)), citizens, enabled, city.currentDate);
  // Ignore disabled postings in Economy without changing the saved assignments.
  const gateGuards = active.find(b => b.id === "palisade")?.workers ?? 0;
  const population = citizens.filter((c) => c.status !== "dead" && c.draft !== 1)
    .map(c => c.buildingId && hidden.includes(c.buildingId) ? { ...c, buildingId: null } : c);
  const total = population.length || (input.fallbackPopulation?.healthy ?? 0) + (input.fallbackPopulation?.injured ?? 0);
  const injured = population.length ? population.filter((c) => c.status === "injured").length : input.fallbackPopulation?.injured ?? 0;
  const deceased = citizens.filter((c) => c.status === "dead" && !c.draft).length;
  const present = total - population.filter((c) => c.away === 1).length;
  const { effectiveMorale: morale } = cityConditions(city, active, present, deceased, injured);
  const food = foodBudget(citizens, active);
  const notables = population.filter(c => c.role === "notable" && hasWorkingHealth(c.status)).length;
  const forecastDay = (materials: number) => calculateDailyRates(
    active, total, notables, injured, morale, 100, citizens.length ? food.total : undefined, materials,city.plotState,
  );
  const rates = forecastDay(city.materials);
  // Keep the existing fixed-crew forecast, but never sell work for which there are no supplies.
  const projected = { gold: city.gold, materials: city.materials, food: city.food };
  const limit = storageLimit(input.buildings);
  const outlook = { 10: zero(), 30: zero() };
  for (let day = 1; day <= 30; day++) {
    const daily = day === 1 ? rates : forecastDay(projected.materials);
    projected.gold = round(projected.gold + daily.gold);
    projected.materials = storeBalance(projected.materials, Math.max(0, round(projected.materials + daily.materials)), limit);
    projected.food = storeBalance(projected.food, round(projected.food + daily.food), limit);
    if (day === 10 || day === 30) outlook[day] = { ...projected };
  }
  rates.working = population.filter((c) => c.buildingId !== null && canWork(c)).length;
  rates.freePopulation = Math.max(0, population.filter(canWork).length - rates.working);
  const census = populationSummary(population, active, total, present, concealed);
  const visible = active.filter((b) => !concealed.includes(b.id));
  const guards = active.find(b => b.id === "barracks");
  const land = readLand(city.plotState);
  const sites = visible.filter(b => b.id !== "palisade" && !b.id.startsWith("farm-") &&
    workplaceBlueprint(b.id) && !(b.id==="barge_yard" && b.level==="ruined"));
  const wallVisible = !hidden.includes("palisade") && !concealed.includes("palisade");
  const remainingRuins = plots.filter(p=>p.original==="ruin" && plotLevel(p,land)<0).length;

  const hasConstruction = !!readLand(city.plotState).project || input.buildings.some((b) => b.upgradeEndDate !== null);
  const rows: EconomyBuilding[] = visible.flatMap((building): EconomyBuilding[] => {
    const blueprint = workplaceBlueprint(building.id);
    const stats = blueprint?.[building.level as Level];
    const economic = building.id === "temple" || building.goldPerDay !== 0 || building.matsPerDay !== 0 || building.foodPerDay !== 0 ||
      (blueprint && Object.values(blueprint).some((s) => s.goldPerDay !== 0 || s.matsPerDay !== 0 || s.foodPerDay !== 0 || s.workersMax > 0));
    if (!economic) return [];
    const trade = tradeForBuilding(building.id);
    const status = building.level === "ruined" ? "ruined" : building.upgradeEndDate ? "construction" : isBuildingClosed(building) ? "closed" : "active";
    const category = producesResources(building) ? "production" : "support";
    const assigned = population.filter((c) => c.buildingId === building.id);
    const regular = assigned.filter(canWork);
    function worker(c: Citizen): EconomyWorker {
      const privateIdentity = c.concealed === 1;
      const notable = c.role === "notable";
      const working = isWorker(c);
      const level = trade && !notable && !privateIdentity ? tradeLevel(c[trade.field]) : null;
      // A stronger skill is a comparison, never an automatic recommendation to move a worker.
      const stronger = level && !notable ? visible
        .filter((b) => b.id !== building.id && b.level !== "ruined" && !b.upgradeEndDate)
        .flatMap((b) => {
          const other = tradeForBuilding(b.id);
          const proficiency = other ? tradeLevel(c[other.field]).efficiency : 0;
          return other && proficiency > level.efficiency ? [{ name: other.name, proficiency }] : [];
        }).sort((a, b) => b.proficiency - a.proficiency)[0] : null;
      return {
        id: privateIdentity ? null : c.id,
        name: privateIdentity ? "???" : `${c.firstName} ${c.lastName}`,
        notable, working, exhausted: !privateIdentity && c.status === "exhausted",
        traits: privateIdentity ? [] : c.traits.filter(t => t.revealed).map(t => TRAITS[t.id].name),
        reason: working ? null : c.away ? "Away" : c.status === "injured" ? "Injured" : c.offDuty ? "Off duty · 1 day" : "Cannot work",
        level: level?.name ?? null,
        proficiency: level ? Math.round(level.efficiency * 100) : null,
        strongerTrade: stronger ? `${stronger.name} · ${Math.round(stronger.proficiency * 100)}%` : null,
      };
    }
    const crew = assigned.map(worker).sort((a, b) => Number(b.working) - Number(a.working) || a.name.localeCompare(b.name));
    const capacity = stats?.workersMax ?? 0;
    const vacancies = status === "active" || status === "closed" ? Math.max(0, capacity - assigned.filter(holdsWorkerSlot).length) : 0;
    const candidates = vacancies > 0 ? population.filter((c) => c.buildingId === null && c.concealed !== 1 && canWork(c))
      .sort((a, b) => trade ? b[trade.field] - a[trade.field] || a.id - b.id : a.lastName.localeCompare(b.lastName)).slice(0, 3).map(worker) : [];
    const rowRates = calculateDailyRates([building], 0, 0, 0, morale, 100, 0, city.materials);
    const attention: string[] = [];
    if (status === "active" && stats?.materialCostPerWorker && regular.length * stats.materialCostPerWorker > city.materials) {
      attention.push(city.materials > 0 ? "Low materials · shipbuilding reduced" : "No materials · shipbuilding paused, wages still due");
    }
    if (status === "closed") attention.push("No staff on duty · production and morale bonuses paused");
    if (status === "ruined") attention.push("Restoration needed");
    if (status === "construction") attention.push("Production paused during construction");
    if (vacancies > 0) attention.push(`${vacancies} open worker ${vacancies === 1 ? "position" : "positions"}`);
    if (regular.some((c) => c.concealed !== 1 && trade && tradeLevel(c[trade.field]).efficiency < 1)) attention.push("Novices in the crew");
    if (building.workers !== regular.length) attention.push(`Production records ${building.workers} workers; ${regular.length} eligible residents assigned`);
    if (building.id === "builders_guild" && status === "active" && regular.length > 0 && !hasConstruction) attention.push("No active project; construction practice is paused");
    let service: string | null = null;
    if (building.id === "temple" && status === "active") service = templeService(building.level,stats.moraleBonus ?? 0);
    if (building.id === "builders_guild" && status === "active") service = `${Number(building.effectiveWorkers.toFixed(2))} effective builders`;
    if (building.id === "barracks" && status === "active") {
      const next = townSafety(building.level as Level, building.workers, city.palisadeLevel, present, building.effectiveWorkers, gateGuards);
      service = `Next watch · ${next.total}% town safety including palisade · ${present} residents present`;
    }
    if (building.id === "palisade") {
      service = `Gate duty · ${gateGuards}/4 guards · 2 per gate · +${palisadeBonus(city.palisadeLevel, gateGuards)} town safety`;
      if (vacancies) attention.push("Staff both gates to earn the extra 5 safety points");
    }
    let wagePerUnit: EconomyBuilding["wagePerUnit"] = null;
    if (rowRates.wages > 0 && rowRates.food > 0 && rowRates.materials === 0 && building.goldPerDay === 0) wagePerUnit = { resource: "food", gold: round(rowRates.wages / rowRates.food) };
    else if (rowRates.wages > 0 && rowRates.materials > 0 && rowRates.food === 0 && building.goldPerDay === 0) wagePerUnit = { resource: "materials", gold: round(rowRates.wages / rowRates.materials) };
    const known = crew.filter((c) => c.working && !c.notable);
    // Concealed identities must not disclose their training through an average.
    const average = known.length && known.every((c) => c.proficiency !== null) ? Math.round(known.reduce((sum, c) => sum + c.proficiency!, 0) / known.length) : null;
    return [{
      id: building.id, name: building.name, level: building.level, category, status,
      production: { gold: rowRates.gold, materials: rowRates.materials, food: rowRates.food }, wages: rowRates.wages,
      recordedWorkers: building.workers, assignedWorkers: regular.length, notableWorkers: building.notableWorkers,
      capacity, vacancies, averageProficiency: trade ? average : null, trade: trade?.name ?? null,
      trained: known.filter((c) => c.proficiency !== null && c.proficiency >= 100).length,
      attention, workers: crew, candidates, service, wagePerUnit,
    }];
  }).sort((a, b) => a.name.localeCompare(b.name));
  const otherActivity = zero();
  for (const building of active.filter((b) => concealed.includes(b.id))) {
    const value = calculateDailyRates([building], 0, 0, 0, morale, 100, 0, city.materials);
    for (const resource of resources) otherActivity[resource] = round(otherActivity[resource] + value[resource]);
  }
  const rounding = zero();
  for (const resource of resources) {
    const sum = rows.reduce((value, row) => value + row.production[resource], 0) + otherActivity[resource] - (resource === "food" ? rates.foodConsumption : 0);
    rounding[resource] = round(rates[resource] - sum);
  }
  return {
    achievements: city.rebuildingVisible ? JSON.parse(city.achievements || "{}") : {},
    rebuilding: city.rebuildingVisible ? rebuilding(readGoals(city.rebuildingGoals), {
      buildings: sites.filter(b=>b.id!=="residential" && (b.level==="level_3" || b.level==="level_4")).length
        + Number(wallVisible && city.palisadeLevel>=3),
      ruins: sites.filter(b=>b.level==="ruined").length + remainingRuins + Number(wallVisible && city.palisadeLevel===0),
      population: total, gold: city.gold, morale,
      guards: (guards?.workers ?? 0) + gateGuards,
    }) : null,
    population: census, outlook, foodGroups: food.groups, date: city.currentDate, stock: { gold: city.gold, materials: city.materials, food: city.food }, rates,
    professionsEnabled: enabled, morale, freeWorkers: rates.freePopulation,
    buildings: rows, otherActivity, rounding,
  };
}

/** A fixed-rate estimate only; the DM's actual time advance accounts for changing morale and proficiency. */
export function daysOfSupply(stock: number, dailyRate: number): number | null {
  if (dailyRate >= 0) return null;
  return Math.max(0, stock / -dailyRate);
}
