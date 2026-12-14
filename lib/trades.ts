import type { Building, Citizen } from "./schema";
import { canWork, citizenTypeLabel } from "./names";

export const TRADES = [
  { id: "construction", field: "constructionDays", idleField: "constructionIdleDays", name: "Construction", buildingId: "builders_guild", roleName: "Builder", icon: "hammer" },
  { id: "fishing", field: "fishingDays", idleField: "fishingIdleDays", name: "Fishing", buildingId: "fishery", roleName: "Fisher", icon: "fish" },
  { id: "woodcutting", field: "woodcuttingDays", idleField: "woodcuttingIdleDays", name: "Woodcutting", buildingId: "lumberyard", roleName: "Woodcutter", icon: "axe" },
  { id: "guarding", field: "guardDays", idleField: "guardIdleDays", name: "Guard duty", buildingId: "barracks", roleName: "Guard", icon: "shield" },
] as const;
export type Trade = typeof TRADES[number];
export type Experience = Pick<Citizen, Trade["field"]>;
export const TRADE_DECAY_INTERVAL = 7;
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
  return TRADES.find((trade) => trade.buildingId === buildingId) ?? null;
}
export function citizenRoleLabel(citizen: Pick<Citizen, "role" | "npcRole" | "age" | "race" | "status" | "buildingId">) {
  const type = citizenTypeLabel(citizen);
  if (citizen.role === "notable") return citizen.npcRole?.trim() || type;
  if (type !== "Citizen" || citizen.status === "dead") return type;
  if (citizen.role === "homemaker") return "Homemaker";
  return tradeForBuilding(citizen.buildingId)?.roleName ?? type;
}

export function experienceOf(citizen: Experience): Experience {
  return { constructionDays: citizen.constructionDays, fishingDays: citizen.fishingDays, woodcuttingDays: citizen.woodcuttingDays, guardDays: citizen.guardDays };
}

export type WorkforceBuilding = Building & { effectiveWorkers?: number; tradeEfficiencyEnabled?: boolean };
/** Efficiency only changes regular worker output. Notable production and wages keep their base rates. */
export function withWorkforce<T extends Building>(buildings: T[], citizens: Citizen[], enabled: boolean): (T & { effectiveWorkers: number; tradeEfficiencyEnabled: boolean })[] {
  return buildings.map((building) => {
    if (!enabled && !citizens.length) return { ...building, effectiveWorkers: building.workers, tradeEfficiencyEnabled: false };
    const assigned = citizens.filter((c) => c.buildingId === building.id && c.draft !== 1);
    const regular = assigned.filter(canWork);
    const trade = enabled ? tradeForBuilding(building.id) : null;
    return {
      ...building,
      tradeEfficiencyEnabled: enabled,
      workers: regular.length,
      notableWorkers: assigned.filter((c) => c.role === "notable" && c.status === "healthy" && !c.away).length,
      effectiveWorkers: regular.reduce((sum, c) => sum + (trade ? tradeLevel(c[trade.field]).efficiency : 1), 0),
    };
  });
}

export function canPractise(citizen: Citizen, buildings: Building[], hidden: string[]) {
  if (!canWork(citizen) || citizen.draft === 1) return false;
  const trade = tradeForBuilding(citizen.buildingId);
  const workplace = buildings.find((b) => b.id === citizen.buildingId);
  if (!trade || !workplace || workplace.level === "ruined" || workplace.upgradeEndDate || hidden.includes(workplace.id)) return false;
  return trade.id !== "construction" || buildings.some((b) => b.upgradeEndDate !== null);
}

export function trainingStateOf(citizen: TrainingState): TrainingState {
  return { ...experienceOf(citizen), constructionIdleDays: citizen.constructionIdleDays, fishingIdleDays: citizen.fishingIdleDays, woodcuttingIdleDays: citizen.woodcuttingIdleDays, guardIdleDays: citizen.guardIdleDays };
}

/** Called once per genuinely new calendar day, after production. */
export function advancePracticeDay(citizen: Citizen, buildings: Building[], hidden: string[]) {
  if (citizen.draft === 1 || citizen.status === "dead" || citizen.role === "notable") return;
  const practising = canPractise(citizen, buildings, hidden) ? tradeForBuilding(citizen.buildingId) : null;
  for (const trade of TRADES) {
    if (practising?.id === trade.id) {
      citizen[trade.field] += 1;
      citizen[trade.idleField] = 0;
    } else if (citizen[trade.field] > 0) {
      citizen[trade.idleField] += 1;
      if (citizen[trade.idleField] >= TRADE_DECAY_INTERVAL) {
        citizen[trade.field] = Math.max(0, citizen[trade.field] - 1);
        citizen[trade.idleField] = 0;
      }
    } else {
      citizen[trade.idleField] = 0;
    }
  }
}
