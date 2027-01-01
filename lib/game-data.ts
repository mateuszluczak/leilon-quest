export type Level = "ruined" | "level_1" | "level_2" | "level_3" | "level_4";

export type BuildingStaffing = Pick<import("./schema").Building, "id" | "level" | "upgradeEndDate" | "workers" | "notableWorkers">;

export function isBuildingClosed(b: BuildingStaffing): boolean {
  const needsStaff = b.id === "aubreys_shoppe" || usesHelpers(b.id);
  return needsStaff && b.level !== "ruined" && !b.upgradeEndDate && b.workers === 0 && b.notableWorkers === 0;
}

export function buildingStatusLabel(building: BuildingStaffing, label: string): string {
  if(building.id==="settlers_camp" && !building.upgradeEndDate)return "Temporary shelter";
  return isBuildingClosed(building) ? `${label} · Closed` : label;
}

export const NEXT_LEVEL: Record<Level, Level | null> = {
  ruined: "level_1",
  level_1: "level_2",
  level_2: "level_3",
  level_3: null,
  level_4: null,
};

export function nextBuildingLevel(id: string, level: Level): Level | null {
  if(id==="settlers_camp")return null;
  return NEXT_LEVEL[level];
}

export const PREV_LEVEL: Record<Level, Level | null> = {
  ruined: null,
  level_1: "ruined",
  level_2: "level_1",
  level_3: "level_2",
  level_4: "level_3",
};

export const LEVEL_LABEL: Record<Level, string> = {
  ruined: "Ruined",
  level_1: "Level 1",
  level_2: "Level 2",
  level_3: "Level 3",
  level_4: "Level 4",
};

export type LevelStats = {
  goldPerDay: number;       // flat gold income per day (no workers needed)
  matsPerDay: number;       // flat materials per day
  foodPerDay: number;       // flat food per day
  workersMax: number;       // max assignable workers at this level (0 = no worker slots)
  wagePerWorker: number;    // gold cost per worker per day
  materialCostPerWorker?: number; // supplies consumed per staffed full day
  goldPerWorker?: number;   // additional income per helper, before wages
  matsPerWorker: number;    // materials produced per worker per day
  foodPerWorker: number;    // food produced per worker per day
  housingCapacity: number;  // number of living citizens this building can house at this level
  graveCapacity?: number;   // grave slots (graveyard only) — separate from living housing
  moraleBonus?: number;     // flat morale bonus while this building is active at this level
  upgradeCost: { gold: number; materials: number } | null;
  upgradeDays: number;      // base days for the upgrade to next level (0 = not upgradeable)
};

export const GATE_GUARDS = 2 * 2;
const unstaffedWall: LevelStats = {
  goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0,
  matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: null, upgradeDays: 0,
};

// Temporary shelter reduces the penalty without adding permanent homes.
export const FULL_HOUSING_PENALTY_PERCENT = 25;
export const HOUSING_PENALTY: Record<Level, number> = {
  ruined: 20, level_1: 15, level_2: 10, level_3: 5, level_4: 5,
};

export function campEffect(level: Level) {
  return `−${HOUSING_PENALTY[level]} morale at ${FULL_HOUSING_PENALTY_PERCENT}% or more unhoused, proportionally less below that`;
}

export function countsNotableOutput(id: string) {
  return !usesHelpers(id) && id !== "barge_yard";
}

export function usesHelpers(id: string | null) {
  return id === "pinchwit_farm" || id === "smithy" || id === "tavern";
}

/**
 * Legacy fallback for towns without individual citizen records.
 * foodConsumption = ceil(population / FOOD_PER_POPULATION)
 */
export const FOOD_PER_POPULATION = 5;

/**
 * Single source of truth for building stats at each level.
 *
 * Worker-based buildings (fishery, lumberyard): production scales with
 * assigned workers; each worker earns wagePerWorker gold/day.
 *
 * Flat buildings: produce at a fixed rate regardless of workers.
 */
export const homes = {
  house: {size:[3,3], unit:1},
  houseM: {size:[4,5], unit:2},
  houseL: {size:[6,6], unit:3},
} as const;

export function homeStep(key:keyof typeof homes, target:number) {
  const {size,unit}=homes[key];
  const gold=unit*([0,20,12,14][target]??0);
  return {size, beds:unit*(target+1), food:0, gold, materials:gold/2, days:unit+1};
}

function largeHouse(level:number): LevelStats {
  const next=level<3 ? homeStep("houseL",level+1) : null;
  return {goldPerDay:0,matsPerDay:0,foodPerDay:0,workersMax:0,wagePerWorker:0,matsPerWorker:0,foodPerWorker:0,
    housingCapacity:level ? homeStep("houseL",level).beds : 0,
    upgradeCost:next ? {gold:next.gold,materials:next.materials} : null,upgradeDays:next?.days??0};
}

export const BUILDING_BLUEPRINTS: Record<string, Record<Exclude<Level, "level_4">, LevelStats> & Record<string, LevelStats>> = {
  warehouse: {
    ruined: {...unstaffedWall, upgradeCost:{gold:80, materials:45}, upgradeDays:2},
    level_1: {...unstaffedWall, upgradeCost:{gold:150, materials:80}, upgradeDays:4},
    level_2: {...unstaffedWall, upgradeCost:{gold:250, materials:140}, upgradeDays:6},
    level_3: {...unstaffedWall},
  },
  fishery: {
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0,  wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 100, materials: 45 }, upgradeDays: 3 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 5,  wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 3, housingCapacity: 0, upgradeCost: { gold: 150, materials: 70 }, upgradeDays: 5 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 10, wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 5, housingCapacity: 0, upgradeCost: { gold: 250, materials: 115 }, upgradeDays: 6 },
    level_3: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 15, wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 7, housingCapacity: 0, upgradeCost: null,                           upgradeDays: 0 },
  },
  market: {
    ruined:  { goldPerDay: 0,  matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 120, materials: 60 }, upgradeDays: 2 },
    level_1: { goldPerDay: 8,  matsPerDay: 0, foodPerDay: 3, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 180, materials: 90 }, upgradeDays: 3 },
    level_2: { goldPerDay: 15, matsPerDay: 0, foodPerDay: 5, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 300, materials: 150 }, upgradeDays: 5 },
    level_3: { goldPerDay: 25, matsPerDay: 0, foodPerDay: 8, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: null,                           upgradeDays: 0 },
  },
  tavern: {
    ruined:  { goldPerDay: 0,  matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0,                upgradeCost: { gold: 80, materials: 40 }, upgradeDays: 2 },
    level_1: { goldPerDay: 6,  matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0,                upgradeCost: { gold: 120, materials: 60 }, upgradeDays: 3 },
    level_2: { goldPerDay: 10, matsPerDay: 0, foodPerDay: 0, workersMax: 1, wagePerWorker: 1, goldPerWorker: 2, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, moraleBonus: 10, upgradeCost: { gold: 200, materials: 100 }, upgradeDays: 5 },
    level_3: { goldPerDay: 16, matsPerDay: 0, foodPerDay: 0, workersMax: 2, wagePerWorker: 1, goldPerWorker: 2, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, moraleBonus: 20, upgradeCost: null,                           upgradeDays: 0 },
  },
  temple: {
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0,                upgradeCost: { gold: 90, materials: 50 }, upgradeDays: 3 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, moraleBonus: 5, upgradeCost: { gold: 135, materials: 75 }, upgradeDays: 5 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, moraleBonus: 10, upgradeCost: { gold: 225, materials: 125 }, upgradeDays: 6 },
    level_3: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, moraleBonus: 20, upgradeCost: null,                           upgradeDays: 0 },
  },
  tower_of_talivar: {
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 150, materials: 100 }, upgradeDays: 5 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 250, materials: 150 }, upgradeDays: 5 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 400, materials: 250 }, upgradeDays: 6 },
    level_3: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: null,                            upgradeDays: 0 },
  },
  smithy: {
    ruined:  { goldPerDay: 0, matsPerDay: 0,  foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 60, materials: 75 }, upgradeDays: 3 },
    level_1: { goldPerDay: 0, matsPerDay: 5,  foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 90, materials: 115 }, upgradeDays: 3 },
    level_2: { goldPerDay: 0, matsPerDay: 10, foodPerDay: 0, workersMax: 1, wagePerWorker: 1, matsPerWorker: 4, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 150, materials: 190 }, upgradeDays: 5 },
    level_3: { goldPerDay: 0, matsPerDay: 18, foodPerDay: 0, workersMax: 2, wagePerWorker: 1, matsPerWorker: 4, foodPerWorker: 0, housingCapacity: 0, upgradeCost: null,                           upgradeDays: 0 },
  },
  palisade: {
    ruined: unstaffedWall, level_1: unstaffedWall,
    level_2: { ...unstaffedWall, workersMax: GATE_GUARDS, wagePerWorker: 1 },
    level_3: { ...unstaffedWall, workersMax: GATE_GUARDS, wagePerWorker: 1 },
  },
  barracks: {
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0,  wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 100, materials: 90 }, upgradeDays: 3 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 10,  wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 130, materials: 110 }, upgradeDays: 5 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 20, wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 200, materials: 180 }, upgradeDays: 6 },
    level_3: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 30, wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: null,                           upgradeDays: 0 },
  },
  graveyard: {
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, graveCapacity:  0, upgradeCost: { gold: 60, materials: 60 }, upgradeDays: 2 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, graveCapacity: 10, upgradeCost: { gold: 90, materials: 90 }, upgradeDays: 3 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, graveCapacity: 20, upgradeCost: { gold: 150, materials: 150 }, upgradeDays: 5 },
    level_3: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, graveCapacity: 35, upgradeCost: null,                           upgradeDays: 0 },
  },
  lumberyard: {
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0,  wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 100, materials: 90 }, upgradeDays: 2 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 10, wagePerWorker: 1, matsPerWorker: 2, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 150, materials: 135 }, upgradeDays: 3 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 15, wagePerWorker: 1, matsPerWorker: 4, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 250, materials: 225 }, upgradeDays: 5 },
    level_3: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 20, wagePerWorker: 1, matsPerWorker: 6, foodPerWorker: 0, housingCapacity: 0, upgradeCost: null,                           upgradeDays: 0 },
  },
  pinchwit_farm: {
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay:  0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 60, materials: 30 }, upgradeDays: 2 },
    level_1: { goldPerDay: 3, matsPerDay: 0, foodPerDay: -2, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 90, materials: 45 }, upgradeDays: 3 },
    level_2: { goldPerDay: 6, matsPerDay: 0, foodPerDay: -4, workersMax: 2, wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 5, housingCapacity: 0, upgradeCost: { gold: 150, materials: 75 }, upgradeDays: 5 },
    level_3: { goldPerDay: 10, matsPerDay: 0, foodPerDay: -7, workersMax: 4, wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 5, housingCapacity: 0, upgradeCost: null,                           upgradeDays: 0 },
  },
  builders_guild: {
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0,  wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 80, materials: 45 }, upgradeDays: 2 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 10, wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 100, materials: 60 }, upgradeDays: 3 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 15, wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 160, materials: 100 }, upgradeDays: 5 },
    level_3: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 20, wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: null,                           upgradeDays: 0 },
  },
  barge_yard: {
    ruined:  { goldPerDay: 0,  matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 100, materials: 80 }, upgradeDays: 3 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 2, wagePerWorker: 1, goldPerWorker: 5, materialCostPerWorker: 2, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 150, materials: 120 }, upgradeDays: 4 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 4, wagePerWorker: 1, goldPerWorker: 6, materialCostPerWorker: 2, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 250, materials: 200 }, upgradeDays: 6 },
    level_3: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 6, wagePerWorker: 1, goldPerWorker: 7, materialCostPerWorker: 2, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: null,                           upgradeDays: 0 },
  },
  // ── Special locations ──────────────────────────────────────────────────────
  aubreys_shoppe: {
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 80, materials: 40 }, upgradeDays: 2 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 120, materials: 60 }, upgradeDays: 4 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 200, materials: 100 }, upgradeDays: 6 },
    level_3: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: null, upgradeDays: 0 },
  },
  // ── Housing buildings ──────────────────────────────────────────────────────
  settlers_camp: {
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 40,  materials: 45  }, upgradeDays: 2 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 100, materials: 120 }, upgradeDays: 3 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 200, materials: 240 }, upgradeDays: 5 },
    level_3: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: null,                           upgradeDays: 0 },
  },
  residential: {
    ruined:largeHouse(0), level_1:largeHouse(1), level_2:largeHouse(2), level_3:largeHouse(3),
    level_4:largeHouse(4), // Read older saves; no new level IV projects.
  },
};

/**
 * Market exchange rate per level — a single multiplier used symmetrically:
 *   Buy  1 unit of materials/food  → costs  ceil(1 × rate) gold
 *   Sell rate units of materials/food → yields 1 gold  (i.e. sell N → floor(N / rate) gold)
 *
 * Level 1: 2:1 — small market, traders charge double
 * Level 2: 1.5:1 — established market, modest fee
 * Level 3: 1.25:1 — prosperous market
 */
export const MARKET_RATES: Record<Level, number | null> = {
  ruined:  null,
  level_1: 2,
  level_2: 1.5,
  level_3: 1.25,
  level_4: null,
};

export const GUARD_SAFETY_CAP: Record<Level, number> = {
  ruined: 0, level_1: 80, level_2: 90, level_3: 99, level_4: 99,
};

// Indexed by the current level. Each entry describes the next upgrade.
export const PALISADE_UPGRADES = [
  { name: "Fixed Palisade", safety: 5, days: 10, cost: { gold: 60, materials: 300 } },
  { name: "Gates", safety: 10, days: 7, cost: { gold: 120, materials: 400 } },
  { name: "Reinforced Walls", safety: 15, days: 14, cost: { gold: 200, materials: 500 } },
] as const;

export function palisadeUpgrade(level: number) {
  return PALISADE_UPGRADES[level] ?? null;
}

export function palisadeBonus(level: number, gateGuards = 0) {
  const maximum = PALISADE_UPGRADES[level - 1]?.safety ?? 0;
  return level >= 2 && gateGuards < GATE_GUARDS ? maximum - 5 : maximum;
}

// Half the patrol workload is fixed (gates, docks, perimeter). The rest
// scales with the population in town, with the original balance at 40.
const PATROL_BASE_POPULATION = 40;

export function townSafety(level: Level, workers: number, palisadeLevel: number, present: number, effectiveWorkers = workers, gateGuards = 0) {
  const capacity = BUILDING_BLUEPRINTS.barracks[level].workersMax;
  const guards = Math.min(capacity, Math.max(0, workers));
  const workload = (1 + Math.max(0, present) / PATROL_BASE_POPULATION) / 2;
  const strength = guards ? Math.max(0, effectiveWorkers) / workload : 0;
  const points = Math.min(5, strength) * 16
    + Math.min(5, Math.max(0, strength - 5)) * 2
    + Math.max(0, strength - 10) * 1.8;
  const patrol = Math.min(GUARD_SAFETY_CAP[level], Math.round(points));
  const palisade = palisadeBonus(palisadeLevel, gateGuards);
  return { guards, capacity, patrol, palisade, workload, total: Math.min(99, patrol + palisade) };
}

/** Same completion effects for a scheduled project and a GM level change. */
export function completedUpgrade(id: string, level: Level) {
  const stats = BUILDING_BLUEPRINTS[id]?.[level];
  return {
    level,
    ...(stats && { goldPerDay: stats.goldPerDay, matsPerDay: stats.matsPerDay, foodPerDay: stats.foodPerDay }),
    upgradeEndDate: null, upgradePrevLevel: null, upgradeBuildersCount: null,
  };
}

function farmStats(workersMax:number,foodPerWorker:number):LevelStats {
  return {workersMax,foodPerWorker,wagePerWorker:1,foodPerDay:0,goldPerDay:0,matsPerDay:0,
    matsPerWorker:0,housingCapacity:0,upgradeCost:null,upgradeDays:0};
}
// Plot farms are fixed-size workplaces. The tier encodes size, not an upgrade path.
export const farmBlueprint = {
  ruined:farmStats(0,0), level_1:farmStats(1,2), level_2:farmStats(2,2.5), level_3:farmStats(3,3),
};
export function workplaceBlueprint(id:string): typeof BUILDING_BLUEPRINTS[string] {
  return id.startsWith("farm-") ? farmBlueprint : BUILDING_BLUEPRINTS[id];
}

export function producesResources(b: Pick<import("./schema").Building,"id"|"goldPerDay"|"matsPerDay"|"foodPerDay">){
  return b.goldPerDay>0 || b.matsPerDay>0 || b.foodPerDay>0 ||
    Object.values(workplaceBlueprint(b.id)??{}).some(s=>s.goldPerDay>0 || s.matsPerDay>0 ||
      s.foodPerDay>0 || (s.goldPerWorker??0)>0 || s.matsPerWorker>0 || s.foodPerWorker>0);
}
