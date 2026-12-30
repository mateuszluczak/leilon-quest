import { blockCapacity, plotBeds, readLand } from "./plots";
import type { City } from "./schema";
import type { WorkforceBuilding } from "./trades";
import { workplaceBlueprint, FOOD_PER_POPULATION, FULL_HOUSING_PENALTY_PERCENT, HOUSING_PENALTY, countsNotableOutput, isBuildingClosed, type BuildingStaffing, type Level, type LevelStats } from "./game-data";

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

export function burialPenalty(unburied: number) {
  return Math.min(40, Math.max(0, unburied) * 5);
}

export function debtPenalty(gold: number, days: number) {
  return gold < 0 ? Math.min(40, 10 + Math.max(0, days - 1) * 5) : 0;
}

export function clampMorale(value: number) {
  return Math.max(-100, Math.min(100, value));
}

// All projections use completed capacity, even during a housing or cemetery upgrade.
export function cityConditions(
  city: Pick<City, "gold" | "morale" | "stormActive" | "foodShortage" | "debtDays"> & Partial<Pick<City,"plotState">>,
  buildings: BuildingStaffing[],
  present: number, dead: number, injured: number,
) {
  let capacity = city.plotState ? plotBeds(readLand(city.plotState)) : 0, graveCapacity = 0, bonus = 0;
  let maxHousingPenalty = HOUSING_PENALTY.ruined;
  for (const b of buildings) {
    const level = b.level as Level;
    const stats = workplaceBlueprint(b.id)?.[level];
    if (!stats) continue;
    capacity += b.id === "residential" && city.plotState ? blockCapacity(b.level) : stats.housingCapacity;
    graveCapacity += stats.graveCapacity ?? 0;
    if (b.id === "settlers_camp") maxHousingPenalty = HOUSING_PENALTY[level];
    if (!b.upgradeEndDate && !isBuildingClosed(b)) bonus += stats.moraleBonus ?? 0;
  }
  const settlers = Math.max(0, present - capacity);
  const penalty = present > 0
    ? Math.min(maxHousingPenalty, Math.ceil(maxHousingPenalty * settlers * 100 / (present * FULL_HOUSING_PENALTY_PERCENT)))
    : 0;
  const unburied = Math.max(0, dead - graveCapacity);
  const gravePenalty = burialPenalty(unburied);
  const hunger = city.foodShortage > 0 ? 20 : 0;
  const debt = debtPenalty(city.gold, city.debtDays);
  const moraleModifier = bonus - penalty - gravePenalty - injured * 2 - hunger - debt - (city.stormActive ? 20 : 0);
  return {
    housing: { capacity, settlers, penalty, graveCapacity, unburied, gravePenalty, present },
    moraleModifier, effectiveMorale: clampMorale(city.morale + moraleModifier),
  };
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
  goldFromWorkers: number;
  materialsFromBuildings: number;
  materialsFromWorkers: number;
  materialsUsed: number;
  materialsNeeded: number;
  foodFromBuildings: number;
  foodFromWorkers: number;
  moraleMultiplier: number; // (100 + effectiveMorale) / 100
}

/** Crew totals before morale and partial production. Notables work for free. */
export function dailyCrewTotals(b: WorkforceBuilding, stats: LevelStats, availableMaterials: number, fraction = 1) {
  const wagePerWorker = b.wagePerWorker ?? stats.wagePerWorker;
  const matsPerWorker = b.matsPerWorker ?? stats.matsPerWorker;
  const foodPerWorker = b.foodPerWorker ?? stats.foodPerWorker;
  const notableOutput = countsNotableOutput(b.id) ? b.effectiveNotables ?? b.notableWorkers ?? 0 : 0;
  // Only opening stock can be used. Proficiency changes revenue, not input cost.
  const materialsNeeded = (stats.materialCostPerWorker ?? 0) * b.workers * fraction;
  const materialsUsed = Math.min(materialsNeeded, Math.max(0, availableMaterials));
  const supplied = materialsNeeded > 0 ? materialsUsed / materialsNeeded : 1;
  const output = (b.effectiveWorkers ?? b.workers) + notableOutput;
  return {
    output, wagePerWorker, matsPerWorker, foodPerWorker, materialsNeeded, materialsUsed, supplied,
    wages: (b.wageUnits ?? b.workers) * wagePerWorker,
    gold: output * (stats.goldPerWorker ?? 0) * supplied,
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
  availableMaterials = 0,
  plotState?:string,
): DailyRates {
  let wages = 0;
  let totalWorkers = 0;
  let protectedGold = 0, protectedFood = 0, protectedMaterials = 0;
  let buildingMoraleBonus = 0;

  // Pre-morale gross totals — bookkeeping for the breakdown.
  let goldFromBuildings = 0;
  let goldFromWorkers = 0;
  let materialsFromBuildings = 0;
  let materialsFromWorkers = 0;
  let materialsUsed = 0;
  let materialsNeeded = 0;
  let fixedFeed = 0;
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
    const bp = workplaceBlueprint(b.id);
    if (!bp) continue;
    const stats = bp[b.level as Level];

    if (isBuildingClosed(b)) {
      // The herd still needs feed when nobody is there to sell goats.
      if (b.id === "pinchwit_farm") {
        const feed = Math.min(0, b.foodPerDay);
        fixedFeed += feed;
        foodFromBuildings += feed;
      }
      continue;
    }
    goldFromBuildings += output(b.goldPerDay);
    materialsFromBuildings += output(b.matsPerDay);
    foodFromBuildings += output(b.foodPerDay);
    if (b.id === "pinchwit_farm") fixedFeed += Math.min(0, b.foodPerDay);
    buildingMoraleBonus += stats?.moraleBonus ?? 0;

    // Worker production and wages (DB overrides take precedence over blueprint defaults)
    const notableWorkers = (b as { notableWorkers?: number }).notableWorkers ?? 0;
    const totalAssigned = b.workers + notableWorkers;
    if (totalAssigned > 0) {
      const crew = dailyCrewTotals(b, stats, availableMaterials - materialsUsed, fraction);
      materialsUsed += crew.materialsUsed;
      materialsNeeded += crew.materialsNeeded;
      wages += crew.wages;
      // Cancel morale on Stubborn output and half the penalty on other tieflings.
      const exempt = (b.stubbornOutput ?? 0) + (effectiveMorale < 0 ? (b.resilientOutput ?? 0) / 2 : 0);
      const correction = -effectiveMorale / 100 * exempt * fraction;
      protectedGold += correction * (stats.goldPerWorker ?? 0) * crew.supplied;
      goldFromWorkers += output(crew.gold);
      protectedFood += correction * Math.max(0, crew.foodPerWorker);
      protectedMaterials += correction * Math.max(0, crew.matsPerWorker);
      materialsFromWorkers += output(crew.materials);
      foodFromWorkers += output(crew.food);
      totalWorkers += totalAssigned;
    }
  }

  const foodConsumption = consumption ?? Math.ceil(population / FOOD_PER_POPULATION);

  // Morale affects production. Wages and population consumption are unaffected.
  const goldGross = (goldFromBuildings + goldFromWorkers) * moraleMultiplier + protectedGold;
  const materialsGross = (materialsFromBuildings + materialsFromWorkers) * moraleMultiplier + protectedMaterials;
  const foodGross = (foodFromBuildings + foodFromWorkers - fixedFeed) * moraleMultiplier + fixedFeed + protectedFood;

  const gold = goldGross - wages;
  const materials = materialsGross - materialsUsed;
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
    goldFromWorkers: r1(goldFromWorkers),
    materialsFromBuildings: r1(materialsFromBuildings),
    materialsFromWorkers: r1(materialsFromWorkers),
    materialsUsed: r1(materialsUsed),
    materialsNeeded: r1(materialsNeeded),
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
