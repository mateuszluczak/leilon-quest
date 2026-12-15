import {
  BUILDING_BLUEPRINTS, campEffect, palisadeBonus, townSafety, MARKET_RATES, PALISADE_UPGRADE_COST, PREV_LEVEL,
  computeUpgradeCost, computeUpgradeDays, usesHelpers, type Level, type LevelStats,
} from "./game-data";
import { recoveryPercent } from "./traits";
import type { CitySnapshot } from "./types";

import { GUILD_NAME, guildRequirement, levels, numerals, tierOf } from "./guild";

const names: Record<string, string> = {
  tavern: "Tavern", tower_of_talivar: "Tower of Talivar", barge_yard: "Barge Yard",
  pinchwit_farm: "Pinchwit Farm", smithy: "Smithy", fishery: "Fishery", lumberyard: "Lumberyard",
  market: "Market", builders_guild: GUILD_NAME, temple: "Temple", barracks: "Barracks",
  residential: "Residential Buildings", settlers_camp: "Settlers’ Camp", graveyard: "Graveyard",
  aubreys_shoppe: "Aubrey’s Particularities Shoppe",
};

const unlocks: Record<string, { at: Level; name: string }> = {
  market: { at: "level_1", name: "Exchange" },
  tower_of_talivar: { at: "level_1", name: "Decrees · 1 slot" },
  smithy: { at: "level_3", name: "Enchantments" },
  tavern: { at: "level_3", name: "Expeditions" },
  barge_yard: { at: "level_2", name: "Trade contracts" },
};

type Step = {
  tier: number;
  effects: string[];
  feature?: string;
  requirement: string | null;
  cost: { gold: number; materials: number; days: number } | null;
};

export type Branch = {
  id: string;
  name: string;
  current: number;
  steps: Step[];
  finish?: string | null;
  quest?: string;
  blueprint?: boolean;
  concealed?: boolean;
};

function effects(id: string, level: Level, stats: LevelStats) {
  const result: string[] = [];
  const daily = (value: number, resource: string) => {
    if (value) result.push(`${value > 0 ? "+" : ""}${value} ${resource}/day`);
  };
  daily(stats.goldPerDay, "gold");
  daily(stats.foodPerDay, "food");
  daily(stats.matsPerDay, "materials");
  if (stats.moraleBonus) result.push(`+${stats.moraleBonus}% morale`);
  if (id === "tower_of_talivar" && (level === "level_2" || level === "level_3")) {
    result.push(`+1 decree slot · ${levels.indexOf(level)} total`);
  }
  if (id === "settlers_camp") result.push(campEffect(level));
  if (id === "aubreys_shoppe") {
    const stock = { ruined: 0, level_1: 3, level_2: 6, level_3: 9 }[level];
    result.push(`${stock} items in stock`);
    if (level === "level_2" || level === "level_3") result.push("Sell magic items to Aubrey at the table");
  }
  if (stats.graveCapacity) result.push(`${stats.graveCapacity} graves`, "−5 morale per missing grave, up to −40");
  if (id === "barracks") result.push(`Up to ${townSafety(level, stats.workersMax, 0).patrol}% patrol safety`);
  if (stats.housingCapacity) result.push(`Housing for ${stats.housingCapacity}`);
  if (id === "temple") result.push(`${recoveryPercent(level)}% recovery chance`);
  if (id === "market") result.push(`Exchange ${MARKET_RATES[level]}:1`);
  if (id === "builders_guild") result.push(`Allows level ${numerals[tierOf(level)]} buildings`, "2% off cost & time per effective builder");
  if (stats.workersMax) {
    const role = usesHelpers(id) ? "helper" : id === "barracks" ? "guard" : id === "builders_guild" ? "builder" : "worker";
    result.push(`${stats.workersMax} ${role}${stats.workersMax === 1 ? "" : "s"}`);
    if (stats.goldPerWorker) result.push(`+${stats.goldPerWorker} gold each`);
    if (stats.materialCostPerWorker) result.push(`−${stats.materialCostPerWorker} materials each`);
    if (stats.foodPerWorker) result.push(`+${stats.foodPerWorker} food each`);
    if (stats.matsPerWorker) result.push(`+${stats.matsPerWorker} materials each`);
    result.push(`Wage ${stats.wagePerWorker} gold each`);
  }
  return result;
}

export function techTree({ buildings, city, mapSettings }: CitySnapshot): Branch[] {
  const hidden = new Set(mapSettings.hiddenBuildings);
  const guild = buildings.find(b => b.id === "builders_guild");
  const guildTier = tierOf(guild?.level);
  const crew = guild && !hidden.has(guild.id) && !guild.upgradeEndDate && guildTier > 0
    ? guild.effectiveWorkers ?? guild.workers : 0;
  const branches: Branch[] = [];
  for (const id of new Set([...Object.keys(names), ...Object.keys(BUILDING_BLUEPRINTS), ...buildings.map(b => b.id)])) {
    if (mapSettings.concealedBuildings.includes(id)) {
      branches.push({ id, name: "Unrevealed location", current: 0, steps: [], concealed: true });
      continue;
    }
    const b = hidden.has(id) ? undefined : buildings.find(site => site.id === id);
    const current = tierOf(b?.level);
    const builders = id === "builders_guild" ? 0 : crew;
    const plans = BUILDING_BLUEPRINTS[id];
    const steps: Step[] = [];
    for (const level of levels.slice(1)) {
      const previous = plans?.[PREV_LEVEL[level]!];
      const base = previous?.upgradeCost;
      const tier = levels.indexOf(level);
      if (!base && tier > current) break;
      if (!plans) break;
      const stats = { ...plans[level] };
      if (b) {
        stats.foodPerWorker = b.foodPerWorker ?? stats.foodPerWorker;
        stats.matsPerWorker = b.matsPerWorker ?? stats.matsPerWorker;
        stats.wagePerWorker = b.wagePerWorker ?? stats.wagePerWorker;
        if (tier === current) {
          stats.goldPerDay = b.goldPerDay;
          stats.foodPerDay = b.foodPerDay;
          stats.matsPerDay = b.matsPerDay;
        }
      }
      steps.push({
        tier, effects: effects(id, level, stats),
        requirement: tier > current + (b?.upgradeEndDate ? 1 : 0) ? guildRequirement(id, tier, guildTier) : null,
        feature: unlocks[id]?.at === level ? unlocks[id].name : undefined,
        cost: base ? { ...computeUpgradeCost(base, builders), days: computeUpgradeDays(previous.upgradeDays, builders) } : null,
      });
    }
    const quest = b?.upgradeQuest;
    branches.push({
      id, name: b?.name ?? names[id] ?? id.replaceAll("_", " "), current, steps,
      blueprint: !b, finish: b?.upgradeEndDate,
      quest: quest && quest.status !== "completed" ? (("draft" in quest && quest.draft) ? "Unrevealed quest" : quest.title) : undefined,
    });
  }
  branches.push({
    id: "palisade", name: "Palisade", current: city.palisadeLevel,
    steps: ["Wooden walls & watchposts", "Reinforced stone bastions"].map((effect, i) => ({
      requirement: i >= city.palisadeLevel ? guildRequirement("palisade", i + 1, guildTier) : null,
      tier: i + 1, effects: [effect, `+${palisadeBonus(i + 1)} points to town safety`], cost: { ...PALISADE_UPGRADE_COST[i]!, days: 0 },
    })),
  });
  return branches;
}
