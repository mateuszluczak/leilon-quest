import { workplaceBlueprint, BUILDING_BLUEPRINTS, countsNotableOutput, usesHelpers, type Level } from "./game-data";
import { ancestry, colleagues, decayInterval, efficiencyBonus, hasTrait, isWorker, luckyDay, wageFactor, type Resident } from "./traits";
import type { Building, Citizen } from "./schema";
import { canWork, holdsWorkerSlot, citizenTypeLabel } from "./names";

export const TRADES = [
  { id: "construction", field: "constructionDays", idleField: "constructionIdleDays", name: "Construction", workplaces: ["builders_guild"], roleName: "Builder", icon: "hammer" },
  { id: "fishing", field: "fishingDays", idleField: "fishingIdleDays", name: "Fishing", workplaces: ["fishery"], roleName: "Fisher", icon: "fish" },
  { id: "woodcutting", field: "woodcuttingDays", idleField: "woodcuttingIdleDays", name: "Woodcutting", workplaces: ["lumberyard"], roleName: "Woodcutter", icon: "axe" },
  { id: "guarding", field: "guardDays", idleField: "guardIdleDays", name: "Guard duty", workplaces: ["barracks", "palisade"], roleName: "Guard", icon: "shield" },
  { id: "farming", field: "farmingDays", idleField: "farmingIdleDays", name: "Farming", workplaces: ["pinchwit_farm"], roleName: "Farmer", icon: "sprout" },
  { id: "crafting", field: "craftingDays", idleField: "craftingIdleDays", name: "Crafting", workplaces: ["smithy", "barge_yard", "tavern"], roleName: "Crafter", icon: "anvil" },
] as const;
export type Trade = typeof TRADES[number];
export type Experience = Pick<Citizen, Trade["field"]>;

export type TrainingState = Experience & Pick<Citizen, Trade["idleField"]>;
export const TRADE_LEVELS = [
  { days: 0, name: "Novice", efficiency: 0.9 },
  { days: 5, name: "Trained", efficiency: 1 },
  { days: 15, name: "Skilled", efficiency: 1.05 },
  { days: 30, name: "Specialist", efficiency: 1.1 },
  { days: 60, name: "Master", efficiency: 1.15 },
] as const;

export function tradeLevel(days: number) {
  return [...TRADE_LEVELS].reverse().find((level) => days >= level.days) ?? TRADE_LEVELS[0];
}
export function nextTradeLevel(days: number) {
  return TRADE_LEVELS.find((level) => level.days > days) ?? null;
}
export function tradeForBuilding(buildingId: string | null) {
  if (buildingId?.startsWith("farm-")) return TRADES.find(t=>t.id==="farming")!;
  return TRADES.find(trade => trade.workplaces.some(id => id === buildingId)) ?? null;
}
export function citizenRoleLabel(citizen: Pick<Citizen, "role" | "npcRole" | "age" | "race" | "status" | "buildingId">) {
  const type = citizenTypeLabel(citizen);
  if (citizen.role === "notable") return citizen.npcRole?.trim() || type;
  if (type !== "Citizen" || citizen.status === "dead") return type;
  if (citizen.role === "homemaker") return "Homemaker";
  if (citizen.buildingId === "tavern") return "Helper";
  if (citizen.buildingId === "barge_yard") return "Shipwright";
  return tradeForBuilding(citizen.buildingId)?.roleName ?? type;
}

export function experienceOf(citizen: Experience): Experience {
  return Object.fromEntries(TRADES.map(({ field }) => [field, citizen[field]])) as Experience;
}

export type WorkforceBuilding = Building & {
  reservedSlots?: number; effectiveWorkers?: number; effectiveNotables?: number; wageUnits?: number;
  resilientOutput?: number; stubbornOutput?: number; tradeEfficiencyEnabled?: boolean;
};

export function withWorkforce<T extends Building>(buildings: T[], citizens: Resident[], enabled: boolean, date = "") {
  return buildings.map(building => {
    const crew = citizens.filter(c => c.buildingId === building.id && isWorker(c));
    const regular = crew.filter(canWork);
    const capacity = workplaceBlueprint(building.id)?.[building.level as Level]?.workersMax ?? 0;
    // Guards form watches of five. Empty bunks added by an upgrade must not
    // remove a full watch's Team Player bonus or change its patrol strength.
    const crewCapacity = building.id === "barracks" && capacity > 0
      ? Math.max(1, Math.ceil(regular.length / 5)) * 5 : capacity;
    const occupancy = crewCapacity > 0 ? regular.length / crewCapacity : null;
    const trade = enabled ? tradeForBuilding(building.id) : null;
    let effectiveWorkers = 0, effectiveNotables = 0, resilientOutput = 0, stubbornOutput = 0;
    for (const c of crew) {
      const notable = c.role === "notable";
      if (notable && !countsNotableOutput(building.id)) continue;
      const level = trade && !notable ? tradeLevel(c[trade.field]) : null;
      const bonus = efficiencyBonus(c, crew, building.id, occupancy, (level?.days ?? 0) >= 15);
      let output = (level?.efficiency ?? 1) * (1 + bonus / 100);
      if (ancestry(c) === "halfling" && date && luckyDay(c.id, date) && ["fishery", "lumberyard", "pinchwit_farm", "smithy"].includes(building.id)) output *= 2;
      if (c.status === "exhausted") output *= 0.25;
      if (hasTrait(c, "stubborn")) stubbornOutput += output;
      else if (ancestry(c) === "tiefling") resilientOutput += output;
      if (notable) effectiveNotables += output;
      else effectiveWorkers += output;
    }
    const legacy = !enabled && !citizens.length;
    return {
      reservedSlots: citizens.filter(c=>c.offDuty && c.buildingId === building.id && holdsWorkerSlot(c)).length,
      ...building, tradeEfficiencyEnabled: enabled,
      workers: legacy ? building.workers : regular.length,
      notableWorkers: legacy ? building.notableWorkers : crew.length - regular.length,
      effectiveWorkers: legacy ? building.workers : effectiveWorkers,
      effectiveNotables: legacy ? building.notableWorkers : effectiveNotables,
      wageUnits: legacy ? building.workers : regular.reduce((sum,c) => sum + wageFactor(c), 0),
      resilientOutput, stubbornOutput,
    };
  });
}

export function canPractise(citizen: Citizen, buildings: Building[], hidden: string[], buildingPlot=false) {
  if (!canWork(citizen) || citizen.draft === 1) return false;
  const trade = tradeForBuilding(citizen.buildingId);
  const workplace = buildings.find((b) => b.id === citizen.buildingId);
  if (!workplace || workplace.level === "ruined" || workplace.upgradeEndDate || hidden.includes(workplace.id)) return false;
  if (usesHelpers(workplace.id)) return BUILDING_BLUEPRINTS[workplace.id][workplace.level as Level].workersMax > 0;
  if (!trade) return false;
  return trade.id !== "construction" || buildingPlot || buildings.some((b) => b.upgradeEndDate !== null);
}

export function trainingStateOf(citizen: TrainingState): TrainingState {
  return Object.fromEntries(TRADES.flatMap(({ field, idleField }) => [
    [field, citizen[field]], [idleField, citizen[idleField]],
  ])) as TrainingState;
}

/** Called once per genuinely new calendar day, after production. */
export function advancePracticeDay(citizen: Citizen, buildings: Building[], hidden: string[], crew: Citizen[] = [], practiceFraction = 1, buildingPlot=false) {
  if (citizen.draft === 1 || citizen.status === "dead" || citizen.role === "notable") return;
  const practising = canPractise(citizen, buildings, hidden, buildingPlot) ? tradeForBuilding(citizen.buildingId) : null;
  for (const trade of TRADES) {
    if (practising?.id === trade.id) {
      const race = ancestry(citizen);
      let gain = 100 + (race === "human" ? 10 : race === "half-elf" ? 5 : 0);
      if (hasTrait(citizen, "quick_learner")) gain += 25;
      if (hasTrait(citizen, "slow_learner")) gain -= 25;
      if (colleagues(citizen, crew, "mentor")) gain += 25;
      if (hasTrait(citizen, "competitive") && crew.some(c => canWork(c) && c[trade.field] > citizen[trade.field])) gain += 25;
      const credits = (citizen.practiceCredits[trade.id] ?? 0) + Math.round(gain * practiceFraction);
      citizen.practiceCredits = { ...citizen.practiceCredits, [trade.id]: credits % 100 };
      citizen[trade.field] += Math.floor(credits / 100);
      citizen[trade.idleField] = 0;
    } else if (citizen[trade.field] > 0) {
      citizen[trade.idleField] += 1;
      if (citizen[trade.idleField] >= decayInterval(citizen)) {
        citizen[trade.field] = Math.max(0, citizen[trade.field] - 1);
        citizen[trade.idleField] = 0;
      }
    } else {
      citizen[trade.idleField] = 0;
    }
  }
}
