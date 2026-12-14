import type { Building } from "./schema";
import type { WorkforceBuilding } from "./trades";
import { BUILDING_BLUEPRINTS, FOOD_PER_POPULATION, type Level, type LevelStats } from "./game-data";

/** Parse an in-game date string "YYYY-MM-DD" into a Date object. */
function parseGameDate(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

/** Return the number of whole days between two in-game dates. */
export function daysBetween(fromDate: string, toDate: string): number {
  const from = parseGameDate(fromDate);
  const to = parseGameDate(toDate);
  const ms = to.getTime() - from.getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

/**
 * Compute the effective morale after applying all automatic modifiers:
 * - Building bonuses (temple/tavern level 2+): +10 / +20
 * - Full graveyard: -40
 * - No housing (settlers > 0): -20
 * - Injured citizens: -2 per injured
 * - Negative food: -20
 * - Negative gold: -10
 * - Storm active: -20
 * Result is clamped to [-100, 100].
 */
export function computeEffectiveMorale(
  baseMorale: number,
  graveyardFull: boolean,
  noHousing: boolean,
  extras: {
    buildings?: Building[];
    injuredCount?: number;
    gold?: number;
    food?: number;
    stormActive?: boolean;
  } = {},
): number {
  const { buildings = [], injuredCount = 0, gold = 0, food = 0, stormActive = false } = extras;

  let buildingBonus = 0;
  for (const b of buildings) {
    if (b.level === "ruined" || b.upgradeEndDate) continue;
    const bp = BUILDING_BLUEPRINTS[b.id];
    if (!bp) continue;
    buildingBonus += bp[b.level as Level]?.moraleBonus ?? 0;
  }

  const penalty =
    (graveyardFull ? 40 : 0) +
    (noHousing ? 20 : 0) +
    injuredCount * 2 +
    (food < 0 ? 20 : 0) +
    (gold < 0 ? 10 : 0) +
    (stormActive ? 20 : 0);

  return Math.max(-100, Math.min(100, baseMorale + buildingBonus - penalty));
}

export interface DailyRates {
  gold: number;           // net gold per day (flat income minus wages)
  materials: number;      // net materials per day (flat + worker production)
  food: number;           // net food per day (flat + worker production minus population consumption)
  wages: number;          // total worker wages per day (for display)
  foodConsumption: number;// total food eaten per day (for display)
  working: number;        // citizens currently assigned as workers across buildings
  freePopulation: number; // workable citizens not assigned to any building
  effectiveMorale: number;// effective morale (-100 to 100) after penalties, used as production modifier
  buildingMoraleBonus: number; // morale bonus from temple/tavern (for display)

  // Per-resource breakdown — pre-morale gross figures so the UI can show
  // "Buildings + Workers, then morale modifier, then wages/consumption = net".
  goldFromBuildings: number;
  materialsFromBuildings: number;
  materialsFromWorkers: number;
  foodFromBuildings: number;
  foodFromWorkers: number;
  moraleMultiplier: number; // (100 + effectiveMorale) / 100
}

/** Crew totals before morale and partial production. Notables work for free. */
export function dailyCrewTotals(b: WorkforceBuilding, stats: LevelStats) {
  const wagePerWorker = b.wagePerWorker ?? stats.wagePerWorker;
  const matsPerWorker = b.matsPerWorker ?? stats.matsPerWorker;
  const foodPerWorker = b.foodPerWorker ?? stats.foodPerWorker;
  const output = (b.effectiveWorkers ?? b.workers) + (b.effectiveNotables ?? b.notableWorkers ?? 0);
  return {
    output, wagePerWorker, matsPerWorker, foodPerWorker,
    wages: (b.wageUnits ?? b.workers) * wagePerWorker,
    materials: output * matsPerWorker,
    food: output * foodPerWorker,
  };
}

/**
 * Compute the net daily resource rates given current buildings and population.
 * Worker-based buildings produce based on assigned workers (buildings.workers field).
 * Named residents use individual portions. Legacy towns only have a headcount.
 *
 * effectiveMorale (-100 to 100) scales all production by (100 + morale) / 100.
 * At 0: normal. At +100: double production. At -100: no production.
 * Wages are never affected by morale.
 *
 * Note: working/freePopulation here are derived from buildings.workers, which tracks
 * production assignments. Callers that have citizen data should override these fields
 * with citizen-table counts for accurate headcount display.
 */
export function calculateDailyRates(
  buildings: WorkforceBuilding[],
  population: number,
  npcCount: number = 0,
  injured: number = 0,
  effectiveMorale: number = 0,
  productionPercent = 100,
  consumption?: number,
): DailyRates {
  let wages = 0;
  let totalWorkers = 0;
  let protectedFood = 0, protectedMaterials = 0;
  let buildingMoraleBonus = 0;

  // Pre-morale gross totals — bookkeeping for the breakdown.
  let goldFromBuildings = 0;
  let materialsFromBuildings = 0;
  let materialsFromWorkers = 0;
  let foodFromBuildings = 0;
  let foodFromWorkers = 0;

  const moraleMultiplier = (100 + effectiveMorale) / 100;
  // Scale each positive contribution before summing. Negative building rates are
  // ongoing costs (e.g. Pinchwit Farm), even when there is no production.
  const fraction = productionPercent / 100;
  const output = (rate: number) => rate > 0 ? rate * fraction : rate;

  for (const b of buildings) {
    if (b.level === "ruined") continue;
    if (b.upgradeEndDate) continue; // under construction — no production
    const bp = BUILDING_BLUEPRINTS[b.id];
    if (!bp) continue;
    const stats = bp[b.level as Level];

    goldFromBuildings += output(b.goldPerDay);
    materialsFromBuildings += output(b.matsPerDay);
    foodFromBuildings += output(b.foodPerDay);
    buildingMoraleBonus += stats?.moraleBonus ?? 0;

    // Worker production and wages (DB overrides take precedence over blueprint defaults)
    const notableWorkers = (b as { notableWorkers?: number }).notableWorkers ?? 0;
    const totalAssigned = b.workers + notableWorkers;
    if (totalAssigned > 0) {
      const crew = dailyCrewTotals(b, stats);
      wages += crew.wages;
      // Cancel morale on Stubborn output and half the penalty on other tieflings.
      const exempt = (b.stubbornOutput ?? 0) + (effectiveMorale < 0 ? (b.resilientOutput ?? 0) / 2 : 0);
      const correction = -effectiveMorale / 100 * exempt * fraction;
      protectedFood += correction * Math.max(0, crew.foodPerWorker);
      protectedMaterials += correction * Math.max(0, crew.matsPerWorker);
      materialsFromWorkers += output(crew.materials);
      foodFromWorkers += output(crew.food);
      totalWorkers += totalAssigned;
    }
  }

  const foodConsumption = consumption ?? Math.ceil(population / FOOD_PER_POPULATION);

  // Morale affects production. Wages and population consumption are unaffected.
  const goldGross = goldFromBuildings * moraleMultiplier;
  const materialsGross = (materialsFromBuildings + materialsFromWorkers) * moraleMultiplier + protectedMaterials;
  const foodGross = (foodFromBuildings + foodFromWorkers) * moraleMultiplier + protectedFood;

  const gold = goldGross - wages;
  const materials = materialsGross;
  const food = foodGross - foodConsumption;

  const freePopulation = Math.max(0, population - injured - totalWorkers - npcCount);

  // Keep the existing economy unchanged until the DM explicitly enables trades.
  const precision = consumption !== undefined || buildings.some((building) => building.tradeEfficiencyEnabled) ? 10000 : 10;
  const r1 = (n: number) => Math.round(n * precision) / precision;
  return {
    gold: r1(gold),
    materials: r1(materials),
    food: r1(food),
    wages: r1(wages),
    foodConsumption,
    working: totalWorkers,
    freePopulation,
    effectiveMorale,
    buildingMoraleBonus,
    goldFromBuildings: r1(goldFromBuildings),
    materialsFromBuildings: r1(materialsFromBuildings),
    materialsFromWorkers: r1(materialsFromWorkers),
    foodFromBuildings: r1(foodFromBuildings),
    foodFromWorkers: r1(foodFromWorkers),
    moraleMultiplier,
  };
}

export interface AccrualResult {
  gold: number;
  materials: number;
  food: number;
  days: number;
}

/**
 * Calculate resource changes for elapsed days based on current buildings and population.
 * Includes worker wages, worker production, and food consumption.
 */
export function calculateAccrual(
  fromDate: string,
  toDate: string,
  buildings: WorkforceBuilding[],
  population: number,
  effectiveMorale: number = 0,
): AccrualResult {
  const days = daysBetween(fromDate, toDate);
  if (days <= 0) return { gold: 0, materials: 0, food: 0, days };

  const rates = calculateDailyRates(buildings, population, 0, 0, effectiveMorale);

  return {
    gold: rates.gold * days,
    materials: rates.materials * days,
    food: rates.food * days,
    days,
  };
}
