import { canWork, hasWorkingHealth, citizenTypeLabel, type Race } from "./names";
import type { Building, Citizen } from "./schema";

export const DISCOVERY_DAYS = [3, 7, 14] as const;
export const MAX_TRAITS = DISCOVERY_DAYS.length;

export const RACIAL = {
  human: { name: "Versatile", effect: "+10% experience in every trade.", food: 0.2 },
  gnome: { name: "Gnomish Ingenuity", effect: "+5% efficiency for the whole crew, including the gnome. Multiple gnomes do not stack.", food: 0.2 },
  dwarf: { name: "Stonecunning", effect: "+10% construction efficiency.", food: 0.25 },
  elf: { name: "Elven Memory", effect: "Unused skills last twice as long.", food: 0.15 },
  "half-elf": { name: "Adaptable", effect: "+5% experience. Skills decay every 10 days instead of 7.", food: 0.2 },
  halfling: { name: "Lucky", effect: "5% chance of double food or material output each day.", food: 0.15 },
  lizardfolk: { name: "Natural Hunter", effect: "+10% fishing efficiency.", food: 0.25 },
  tiefling: { name: "Hellish Resilience", effect: "Low morale reduces personal production by half the usual penalty.", food: 0.2 },
} satisfies Record<Race, { name: string; effect: string; food: number }>;

export const TRAITS = {
  hardworking: { name: "Hardworking", effect: "+5% work efficiency." },
  stubborn: { name: "Stubborn", effect: "Personal production ignores both morale bonuses and penalties." },
  clumsy: { name: "Clumsy", effect: "1% chance of injury per full workday, less on partial days." },
  sickly: { name: "Sickly", effect: "Temple recovery chance drops by 10 percentage points." },
  lazy: { name: "Lazy", effect: "−5% work efficiency." },
  perfectionist: { name: "Perfectionist", effect: "+10% efficiency at Skilled or higher." },
  team_player: { name: "Team Player", effect: "+5% efficiency when all regular positions are filled." },
  lone_wolf: { name: "Lone Wolf", effect: "+15% efficiency up to 25% staffing, +10% up to 50%, +5% up to 75%." },
  family: { name: "Family Oriented", effect: "+10% efficiency when working with a close relative." },
  inspiring: { name: "Inspiring", effect: "Co-workers gain 3% efficiency." },
  troublemaker: { name: "Troublemaker", effect: "Co-workers lose 3% efficiency." },
  greedy: { name: "Greedy", effect: "+20% wages." },
  frugal: { name: "Frugal", effect: "−20% wages." },
  mercenary: { name: "Mercenary", effect: "+10% efficiency, +50% wages." },
  mentor: { name: "Mentor", effect: "Co-workers gain 25% more experience." },
  quick_learner: { name: "Quick Learner", effect: "+25% experience." },
  slow_learner: { name: "Slow Learner", effect: "−25% experience." },
  competitive: { name: "Competitive", effect: "+25% experience alongside a more experienced worker." },
  good_memory: { name: "Good Memory", effect: "Unused skills last twice as long." },
  forgetful: { name: "Forgetful", effect: "Unused skills decay twice as fast, rounded up to whole days." },
  light_eater: { name: "Light Eater", effect: "Consumes 50% less food." },
  glutton: { name: "Glutton", effect: "Consumes twice as much food." },
  gourmand: { name: "Gourmand", effect: "+10% efficiency, +50% food consumption." },
  survivalist: { name: "Survivalist", effect: "Needs no food from town stores." },
  cook: { name: "Skilled Cook", effect: "Co-workers consume 10% less food." },
  provider: { name: "Provider", effect: "Close relatives in town consume 15% less food." },
} as const;

export type TraitId = keyof typeof TRAITS;
export const TRAIT_IDS = Object.keys(TRAITS) as TraitId[];
export const RACES = Object.keys(RACIAL) as Race[];
export type CitizenTrait = { id: TraitId; days: number; revealed: boolean };
export type Resident = Citizen & { familyIds?: number[] };
type Holder = Pick<Citizen, "traits">;
type Origin = Pick<Citizen, "race" | "racialOverride">;
export function ancestry(c: Origin): Race {
  return c.racialOverride ?? (RACES.includes(c.race as Race) ? c.race as Race : "human");
}

export function hasTrait(c: Holder, id: TraitId) {
  return c.traits.some(t => t.id === id);
}

const conflicts: TraitId[][] = [
  ["hardworking", "lazy"], ["inspiring", "troublemaker"], ["team_player", "lone_wolf"],
  ["greedy", "frugal", "mercenary"], ["quick_learner", "slow_learner"],
  ["good_memory", "forgetful"], ["light_eater", "glutton", "gourmand", "survivalist"],
];
export function compatibleTraits(ids: readonly TraitId[]) {
  return ids.length <= MAX_TRAITS && new Set(ids).size === ids.length &&
    conflicts.every(group => ids.filter(id => group.includes(id)).length < 2);
}

export function wageFactor(c: Holder) {
  return hasTrait(c, "mercenary") ? 1.5 : hasTrait(c, "greedy") ? 1.2 : hasTrait(c, "frugal") ? 0.8 : 1;
}

export function decayInterval(c: Origin & Holder) {
  const race = ancestry(c);
  const days = race === "elf" ? 14 : race === "half-elf" ? 10 : 7;
  return hasTrait(c, "good_memory") ? days * 2 : hasTrait(c, "forgetful") ? Math.ceil(days / 2) : days;
}

export function isWorker(c: Citizen) {
  return canWork(c) || (c.role === "notable" && hasWorkingHealth(c.status) && !c.away && !c.draft);
}

export function colleagues(c: Citizen, crew: Citizen[], id: TraitId) {
  return crew.some(other => other.id !== c.id && hasTrait(other, id));
}

// A stable daily roll keeps the preview, map and time advancement in agreement.
function dailyRoll(id: number, date: string) {
  let hash = id;
  for (const char of date) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return hash >>> 0;
}

export function luckyDay(id: number, date: string) {
  return dailyRoll(id, date) % 20 === 0;
}

export function workplaceAccident(c: Citizen, date: string, productionPercent: number) {
  return hasTrait(c, "clumsy") && dailyRoll(c.id, "accident:" + date) % 10000 < productionPercent;
}

export function templeService(level:string, morale:number) {
  return `+${morale} morale · ${recoveryPercent(level)}% recovery chance`;
}

export function recoveryPercent(level?: string, patient?: Holder) {
  const base = level === "level_3" ? 95 : level === "level_2" ? 80 : level === "level_1" ? 60 : 0;
  return patient && hasTrait(patient, "sickly") ? Math.max(0, base - 10) : base;
}

export function efficiencyBonus(c: Resident, crew: Resident[], building: string, occupancy: number | null, skilled: boolean) {
  let bonus = crew.some(worker => ancestry(worker) === "gnome") ? 5 : 0;
  if (ancestry(c) === "dwarf" && building === "builders_guild") bonus += 10;
  if (ancestry(c) === "lizardfolk" && building === "fishery") bonus += 10;
  if (hasTrait(c, "hardworking")) bonus += 5;
  if (hasTrait(c, "lazy")) bonus -= 5;
  if (hasTrait(c, "mercenary")) bonus += 10;
  if (hasTrait(c, "gourmand")) bonus += 10;
  if (hasTrait(c, "perfectionist") && skilled) bonus += 10;
  if (occupancy !== null) {
    if (hasTrait(c, "team_player") && occupancy >= 1) bonus += 5;
    if (hasTrait(c, "lone_wolf")) {
      if (occupancy <= 0.25) bonus += 15;
      else if (occupancy <= 0.5) bonus += 10;
      else if (occupancy <= 0.75) bonus += 5;
    }
  }
  if (hasTrait(c, "family") && crew.some(other => c.familyIds?.includes(other.id))) bonus += 10;
  if (colleagues(c, crew, "inspiring")) bonus += 3;
  if (colleagues(c, crew, "troublemaker")) bonus -= 3;
  return Math.min(25, bonus);
}

export function foodBudget(citizens: Resident[], buildings: Building[]) {
  const present = citizens.filter(c => !c.draft && !c.away && c.status !== "dead");
  const supported = new Set(present.filter(c => hasTrait(c, "provider")).flatMap(c => c.familyIds ?? []));
  const open = new Set(buildings.filter(b => b.level !== "ruined" && !b.upgradeEndDate).map(b => b.id));
  const cooks = present.filter(c => isWorker(c) && hasTrait(c, "cook") && c.buildingId && open.has(c.buildingId));
  const portions = new Map<number, number>();
  const groups = { Child: 0, Citizen: 0, Elder: 0 };
  let total = 0;
  for (const c of present) {
    const age = citizenTypeLabel({ ...c, role: "citizen" });
    const base = (RACIAL[c.race as Race]?.food ?? 0.2) * (age === "Child" ? 0.5 : age === "Elder" ? 0.75 : 1);
    groups[age === "Child" || age === "Elder" ? age : "Citizen"] += base;
    let portion = base;
    if (hasTrait(c, "light_eater")) portion *= 0.5;
    if (hasTrait(c, "glutton")) portion *= 2;
    if (hasTrait(c, "gourmand")) portion *= 1.5;
    if (hasTrait(c, "survivalist")) portion = 0;
    if (supported.has(c.id)) portion *= 0.85;
    if (isWorker(c) && cooks.some(other => other.id !== c.id && other.buildingId === c.buildingId)) portion *= 0.9;
    portions.set(c.id, Math.round(portion * 10000) / 10000);
    total += portion;
  }
  return { total: Math.round(total * 10000) / 10000, groups, portions };
}
