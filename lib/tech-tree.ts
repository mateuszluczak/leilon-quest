import { warehouseLimits } from "./storage";
import { PALISADE_PROJECT } from "./gates";
import {
  BUILDING_BLUEPRINTS, GUARD_SAFETY_CAP, MARKET_RATES, palisadeUpgrade, PALISADE_UPGRADES, PREV_LEVEL,
  usesHelpers, type Level, type LevelStats,
} from "./game-data";
import { recoveryPercent } from "./traits";
import type { CitySnapshot } from "./types";

import { GUILD_NAME, guildRequirement, levels, numerals, tierOf } from "./guild";

const names: Record<string, string> = {
  warehouse: "Warehouse", tavern: "Tavern", tower_of_talivar: "Tower of Talivar", barge_yard: "Barge Yard",
  pinchwit_farm: "Pinchwit Farm", smithy: "Smithy", fishery: "Fishery", lumberyard: "Lumberyard",
  market: "Market", builders_guild: GUILD_NAME, temple: "Temple", barracks: "Barracks",
  graveyard: "Graveyard",
  aubreys_shoppe: "Aubrey’s Particularities Shoppe",
};

type Unlock = { name: string; description: string };
const unlocks: Record<string, Partial<Record<Level, Unlock>>> = {
  builders_guild: {
    level_2: {
      name: "Parallel Construction",
      description: "Build two projects at once. Only one can be strategic.",
    },
  },
  aubreys_shoppe: {
    level_1: {
      name: "Magic Item Store",
      description: "Buy magic items from Aubrey’s shop. The selection changes every day.",
    },
    level_2: {
      name: "Magic Item Buyback",
      description: "Sell magic items you no longer need back to Aubrey.",
    },
  },
  market: {
    level_1: {
      name: "Trade",
      description: "Buy and sell food and building materials at the local market.",
    },
  },
  tower_of_talivar: {
    level_1: {
      name: "Decrees · 1 slot",
      description: "Set the laws that shape how citizens live and work in Leilon.",
    },
  },
  smithy: {
    level_3: {
      name: "Enchantments",
      description: "Imbue equipment with magic to grant bonuses to its wearer.",
    },
  },
  tavern: {
    level_3: {
      name: "Expeditions",
      description: "Gather a party of citizens and send them beyond Leilon to bring back rewards.",
    },
  },
  barge_yard: {
    level_2: {
      name: "Trade contracts",
      description: "Send ships to other cities to trade Leilon’s resources for supplies.",
    },
  },
};

type Step = {
  tier: number;
  effects: string[];
  feature?: string;
  description?: string;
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

export function upgradeBenefits(building: CitySnapshot["buildings"][number], level: Level, pl: boolean) {
  const { id } = building;
  const current = building.level as Level;
  const plans = BUILDING_BLUEPRINTS[id];
  const before = plans[current], after = plans[level];
  const details: {label:string; from:string; to:string; resource?:string}[] = [];
  function change(label:string, a:number|null|undefined, b:number|null|undefined, suffix="", resource?:string) {
    if ((a ?? 0) === (b ?? 0)) return;
    const format = (n:number|null|undefined) => n === null ? "—" : (n ?? 0).toLocaleString(pl?"pl":"en")+suffix;
    details.push({label,from:format(a),to:format(b),resource});
  }
  const staff = usesHelpers(id) ? (pl?"Pomocnicy":"Helpers") : id==="barracks" ? (pl?"Strażnicy":"Guards") : (pl?"Pracownicy":"Workers");
  if(id==="warehouse"){
    change(pl?"Żywność":"Food",warehouseLimits[current],warehouseLimits[level],"","food");
    change(pl?"Materiały":"Materials",warehouseLimits[current],warehouseLimits[level],"","materials");
  }
  change(staff,before.workersMax,after.workersMax);
  change(pl?"Miejsca mieszkalne":"Housing capacity",before.housingCapacity,after.housingCapacity);
  change(pl?"Miejsca na groby":"Graves",before.graveCapacity,after.graveCapacity);
  change("Morale",before.moraleBonus,after.moraleBonus,"%");
  for (const [resource, daily, worker, label] of [
    ["gold","goldPerDay","goldPerWorker",pl?"Złoto":"Gold"],
    ["materials","matsPerDay","matsPerWorker",pl?"Materiały":"Materials"],
    ["food","foodPerDay","foodPerWorker",pl?"Żywność":"Food"],
  ] as const) {
    change(label+(pl?" / dzień":" / day"),building[daily] ?? before[daily],after[daily],"",resource);
    const override = worker==="goldPerWorker" ? undefined : building[worker];
    const perWorker = (stats:LevelStats) => stats.workersMax ? override ?? stats[worker] ?? 0 : 0;
    change(label+(pl?" / pracownika dziennie":" / worker per day"),perWorker(before),perWorker(after),"",resource);
    const total = (stats:LevelStats) => stats.workersMax * perWorker(stats);
    if (total(before) || total(after)) change(label+(pl?" / dzień przy pełnej obsadzie":" / day at full staffing"),total(before)+(building[daily]??before[daily]),total(after)+after[daily],"",resource);
  }
  const costs = (stats:LevelStats) => stats.workersMax*(stats.materialCostPerWorker??0);
  change(pl?"Zużycie materiałów / dzień przy pełnej obsadzie":"Material use / day at full staffing",costs(before),costs(after),"","materials");
  const pay = (stats:LevelStats) => stats.workersMax*(building.wagePerWorker??stats.wagePerWorker);
  change(pl?"Płace / dzień przy pełnej obsadzie":"Wages / day at full staffing",pay(before),pay(after),"","gold");
  const a=tierOf(current), b=tierOf(level);
  if (id==="temple") change(pl?"Szansa na wyleczenie":"Recovery chance",recoveryPercent(current),recoveryPercent(level),"%");
  if (id==="market") change(pl?"Kurs wymiany":"Exchange rate",MARKET_RATES[current],MARKET_RATES[level],":1");
  if (id==="barracks") change(pl?"Limit bezpieczeństwa patroli":"Patrol safety cap",GUARD_SAFETY_CAP[current],GUARD_SAFETY_CAP[level],"%");
  if (id==="tower_of_talivar") change(pl?"Liczba dekretów":"Decree slots",a,b);
  if (id==="aubreys_shoppe") change(pl?"Przedmioty w sklepie":"Items in stock",a*3,b*3);
  if (id==="builders_guild") {
    change(pl?"Maks. poziom budynków":"Building level cap",a,b);
    change(pl?"Równoległe budowy":"Concurrent projects",Math.max(1,a),b);
    change(pl?"W tym strategiczne":"Of which strategic",a>=3?2:1,b>=3?2:1);
  }
  return { details, feature: unlocks[id]?.[level]?.name };
}

function effects(id: string, level: Level, stats: LevelStats) {
  const result: string[] = [];
  const daily = (value: number, resource: string) => {
    if (value) result.push(`${value > 0 ? "+" : ""}${value} ${resource}/day`);
  };
  if(id==="warehouse") result.push("Storage per resource · "+warehouseLimits[level]);
  daily(stats.goldPerDay, "gold");
  daily(stats.foodPerDay, "food");
  daily(stats.matsPerDay, "materials");
  if (stats.moraleBonus) result.push(`+${stats.moraleBonus}% morale`);
  if (id === "tower_of_talivar" && (level === "level_2" || level === "level_3")) {
    result.push(`+1 decree slot · ${levels.indexOf(level)} total`);
  }
  if (id === "aubreys_shoppe") {
    const stock = { ruined: 0, level_1: 3, level_2: 6, level_3: 9, level_4: 9 }[level];
    result.push(`${stock} items in stock`);
  }
  if (stats.graveCapacity) result.push(`${stats.graveCapacity} graves`, "−5 morale per missing grave, up to −40");
  if (id === "barracks") result.push(`Up to ${GUARD_SAFETY_CAP[level]}% patrol safety`);
  if (stats.housingCapacity) result.push(`Housing for ${stats.housingCapacity}`);
  if (id === "temple") result.push(`${recoveryPercent(level)}% recovery chance`);
  if (id === "market") result.push(`Exchange ${MARKET_RATES[level]}:1`);
  if (id === "builders_guild") result.push(`Allows level ${numerals[tierOf(level)]} buildings`, ["","1 project","2 projects · 1 strategic","3 projects · 2 strategic"][tierOf(level)]);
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
  const branches: Branch[] = [];
  for (const id of new Set([...Object.keys(names), ...Object.keys(BUILDING_BLUEPRINTS), ...buildings.map(b => b.id)])) {
    if (id === "residential" || id === "settlers_camp" || id === "palisade" || id === PALISADE_PROJECT) continue;
    if (mapSettings.concealedBuildings.includes(id)) {
      branches.push({ id, name: "Unrevealed location", current: 0, steps: [], concealed: true });
      continue;
    }
    const b = hidden.has(id) ? undefined : buildings.find(site => site.id === id);
    const current = tierOf(b?.level);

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
      const unlock = unlocks[id]?.[level];
      steps.push({
        tier, effects: effects(id, level, stats),
        requirement: tier > current + (b?.upgradeEndDate ? 1 : 0) ? guildRequirement(id, tier, guildTier) : null,
        feature: unlock?.name, description: unlock?.description,
        cost: base ? { ...base, days: previous.upgradeDays } : null,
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
    finish: buildings.find(b => b.id === PALISADE_PROJECT)?.upgradeEndDate,
    steps: PALISADE_UPGRADES.map(({ name, safety }, i) => {
      const { cost, days } = palisadeUpgrade(i)!;
      return {
        requirement: i >= city.palisadeLevel ? guildRequirement("palisade", i + 1, guildTier) : null,
        tier: i + 1, effects: [name, `+${safety} points to town safety`, ...(i === 1 ? ["Requires 2 guards per gate · 4 total", "Base wages · 4 gold/day"] : [])],
        cost: { ...cost, days },
      };
    }),
  });
  return branches;
}
