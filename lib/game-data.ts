export type Level = "ruined" | "level_1" | "level_2" | "level_3";

export type BuildingStaffing = Pick<import("./schema").Building, "id" | "level" | "upgradeEndDate" | "workers" | "notableWorkers">;

export function isBuildingClosed(b: BuildingStaffing): boolean {
  const needsStaff = b.id === "aubreys_shoppe" || usesHelpers(b.id);
  return needsStaff && b.level !== "ruined" && !b.upgradeEndDate && b.workers === 0 && b.notableWorkers === 0;
}

export function buildingStatusLabel(building: BuildingStaffing, label: string): string {
  return isBuildingClosed(building) ? `${label} · Closed` : label;
}

export const NEXT_LEVEL: Record<Level, Level | null> = {
  ruined: "level_1",
  level_1: "level_2",
  level_2: "level_3",
  level_3: null,
};

export const PREV_LEVEL: Record<Level, Level | null> = {
  ruined: null,
  level_1: "ruined",
  level_2: "level_1",
  level_3: "level_2",
};

export const LEVEL_LABEL: Record<Level, string> = {
  ruined: "Ruined",
  level_1: "Level 1",
  level_2: "Level 2",
  level_3: "Level 3",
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
  ruined: 20, level_1: 15, level_2: 10, level_3: 5,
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
export const BUILDING_BLUEPRINTS: Record<string, Record<Level, LevelStats>> = {
  fishery: {
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0,  wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 100, materials: 45  }, upgradeDays: 3 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 5,  wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 3, housingCapacity: 0, upgradeCost: { gold: 200, materials: 90  }, upgradeDays: 5 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 10, wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 5, housingCapacity: 0, upgradeCost: { gold: 400, materials: 180 }, upgradeDays: 6 },
    level_3: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 15, wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 7, housingCapacity: 0, upgradeCost: null,                           upgradeDays: 0 },
  },
  market: {
    ruined:  { goldPerDay: 0,  matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 120, materials: 60  }, upgradeDays: 2 },
    level_1: { goldPerDay: 8,  matsPerDay: 0, foodPerDay: 3, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 240, materials: 120 }, upgradeDays: 3 },
    level_2: { goldPerDay: 15, matsPerDay: 0, foodPerDay: 5, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 480, materials: 240 }, upgradeDays: 5 },
    level_3: { goldPerDay: 25, matsPerDay: 0, foodPerDay: 8, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: null,                           upgradeDays: 0 },
  },
  tavern: {
    ruined:  { goldPerDay: 0,  matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0,                upgradeCost: { gold: 80,  materials: 38  }, upgradeDays: 2 },
    level_1: { goldPerDay: 6,  matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0,                upgradeCost: { gold: 160, materials: 75  }, upgradeDays: 3 },
    level_2: { goldPerDay: 10, matsPerDay: 0, foodPerDay: 0, workersMax: 1, wagePerWorker: 1, goldPerWorker: 2, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, moraleBonus: 10, upgradeCost: { gold: 320, materials: 150 }, upgradeDays: 5 },
    level_3: { goldPerDay: 16, matsPerDay: 0, foodPerDay: 0, workersMax: 2, wagePerWorker: 1, goldPerWorker: 2, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, moraleBonus: 20, upgradeCost: null,                           upgradeDays: 0 },
  },
  temple: {
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0,                upgradeCost: { gold: 90,  materials: 53  }, upgradeDays: 3 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 2, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0,                upgradeCost: { gold: 180, materials: 105 }, upgradeDays: 5 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 4, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, moraleBonus: 10, upgradeCost: { gold: 360, materials: 210 }, upgradeDays: 6 },
    level_3: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 7, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, moraleBonus: 20, upgradeCost: null,                           upgradeDays: 0 },
  },
  tower_of_talivar: {
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 320,  materials: 180 }, upgradeDays: 5 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 640,  materials: 360 }, upgradeDays: 5 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 1280, materials: 720 }, upgradeDays: 6 },
    level_3: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: null,                            upgradeDays: 0 },
  },
  smithy: {
    ruined:  { goldPerDay: 0, matsPerDay: 0,  foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 60,  materials: 75  }, upgradeDays: 3 },
    level_1: { goldPerDay: 0, matsPerDay: 5,  foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 120, materials: 150 }, upgradeDays: 3 },
    level_2: { goldPerDay: 0, matsPerDay: 10, foodPerDay: 0, workersMax: 1, wagePerWorker: 1, matsPerWorker: 4, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 240, materials: 300 }, upgradeDays: 5 },
    level_3: { goldPerDay: 0, matsPerDay: 18, foodPerDay: 0, workersMax: 2, wagePerWorker: 1, matsPerWorker: 4, foodPerWorker: 0, housingCapacity: 0, upgradeCost: null,                           upgradeDays: 0 },
  },
  palisade: {
    ruined: unstaffedWall, level_1: unstaffedWall,
    level_2: { ...unstaffedWall, workersMax: GATE_GUARDS, wagePerWorker: 1 },
    level_3: { ...unstaffedWall, workersMax: GATE_GUARDS, wagePerWorker: 1 },
  },
  barracks: {
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0,  wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 100, materials: 90  }, upgradeDays: 3 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 5,  wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 200, materials: 180 }, upgradeDays: 5 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 10, wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 400, materials: 360 }, upgradeDays: 6 },
    level_3: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 15, wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: null,                           upgradeDays: 0 },
  },
  graveyard: {
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, graveCapacity:  0, upgradeCost: { gold: 60,  materials: 60  }, upgradeDays: 2 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, graveCapacity: 10, upgradeCost: { gold: 120, materials: 120 }, upgradeDays: 3 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, graveCapacity: 20, upgradeCost: { gold: 240, materials: 240 }, upgradeDays: 5 },
    level_3: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, graveCapacity: 35, upgradeCost: null,                           upgradeDays: 0 },
  },
  lumberyard: {
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0,  wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 100, materials: 90  }, upgradeDays: 2 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 10, wagePerWorker: 1, matsPerWorker: 2, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 200, materials: 180 }, upgradeDays: 3 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 15, wagePerWorker: 1, matsPerWorker: 4, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 400, materials: 360 }, upgradeDays: 5 },
    level_3: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 20, wagePerWorker: 1, matsPerWorker: 6, foodPerWorker: 0, housingCapacity: 0, upgradeCost: null,                           upgradeDays: 0 },
  },
  pinchwit_farm: {
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay:  0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 60,  materials: 30  }, upgradeDays: 2 },
    level_1: { goldPerDay: 3, matsPerDay: 0, foodPerDay: -2, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 120, materials: 60  }, upgradeDays: 3 },
    level_2: { goldPerDay: 6, matsPerDay: 0, foodPerDay: -4, workersMax: 2, wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 5, housingCapacity: 0, upgradeCost: { gold: 240, materials: 120 }, upgradeDays: 5 },
    level_3: { goldPerDay: 10, matsPerDay: 0, foodPerDay: -7, workersMax: 4, wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 5, housingCapacity: 0, upgradeCost: null,                           upgradeDays: 0 },
  },
  builders_guild: {
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0,  wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 80,  materials: 45  }, upgradeDays: 2 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 10, wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 160, materials: 90  }, upgradeDays: 3 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 15, wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 320, materials: 180 }, upgradeDays: 5 },
    level_3: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 20, wagePerWorker: 1, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: null,                           upgradeDays: 0 },
  },
  barge_yard: {
    ruined:  { goldPerDay: 0,  matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 100, materials: 80  }, upgradeDays: 3 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 2, wagePerWorker: 1, goldPerWorker: 5, materialCostPerWorker: 2, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 200, materials: 160 }, upgradeDays: 4 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 4, wagePerWorker: 1, goldPerWorker: 6, materialCostPerWorker: 2, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 400, materials: 320 }, upgradeDays: 6 },
    level_3: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 6, wagePerWorker: 1, goldPerWorker: 7, materialCostPerWorker: 2, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: null,                           upgradeDays: 0 },
  },
  // ── Special locations ──────────────────────────────────────────────────────
  aubreys_shoppe: {
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 100, materials: 50 }, upgradeDays: 2 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 200, materials: 100 }, upgradeDays: 4 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 0, upgradeCost: { gold: 400, materials: 200 }, upgradeDays: 6 },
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
    ruined:  { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity:  0, upgradeCost: { gold: 120, materials:  60 }, upgradeDays: 5 },
    level_1: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 30, upgradeCost: { gold: 240, materials: 120 }, upgradeDays: 6 },
    level_2: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 50, upgradeCost: { gold: 480, materials: 240 }, upgradeDays: 8 },
    level_3: { goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, workersMax: 0, wagePerWorker: 0, matsPerWorker: 0, foodPerWorker: 0, housingCapacity: 75, upgradeCost: null,                          upgradeDays: 0 },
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
};

/** 2% cost/time reduction per builder assigned, capped at 90%. Does not apply to the guild itself. */
export const BUILDER_DISCOUNT_PER_WORKER = 0.02;
export const BUILDER_DISCOUNT_MAX = 0.9;

/** Compute the discount fraction (0–BUILDER_DISCOUNT_MAX) for a given number of builders. */
export function builderDiscount(buildersCount: number): number {
  return Math.min(buildersCount * BUILDER_DISCOUNT_PER_WORKER, BUILDER_DISCOUNT_MAX);
}

/** Reduce construction days by 2% per builder (minimum 1 day). */
export function computeUpgradeDays(baseDays: number, buildersCount: number): number {
  const discount = builderDiscount(buildersCount);
  return Math.max(1, Math.round(baseDays * (1 - discount)));
}

export function computeUpgradeCost(
  baseCost: { gold: number; materials: number },
  buildersCount: number,
): { gold: number; materials: number } {
  const discount = builderDiscount(buildersCount);
  return {
    gold: Math.ceil(baseCost.gold * (1 - discount)),
    materials: Math.ceil(baseCost.materials * (1 - discount)),
  };
}

export const GUARD_SAFETY_CAP: Record<Level, number> = {
  ruined: 0, level_1: 80, level_2: 90, level_3: 99,
};

// Indexed by the current level. Each entry describes the next upgrade.
export const PALISADE_UPGRADES = [
  { name: "Fixed Palisade", safety: 5, days: 10, cost: { gold: 80, materials: 480 } },
  { name: "Gates", safety: 10, days: 7, cost: { gold: 160, materials: 600 } },
  { name: "Reinforced Walls", safety: 15, days: 14, cost: { gold: 320, materials: 720 } },
] as const;

export function palisadeUpgrade(level: number, builders: number) {
  const step = PALISADE_UPGRADES[level];
  if (!step) return null;
  return { ...step, cost: computeUpgradeCost(step.cost, builders), days: computeUpgradeDays(step.days, builders) };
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
