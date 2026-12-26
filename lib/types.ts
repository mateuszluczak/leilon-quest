import type { Citizen, City, Population } from "./schema";
import type { DailyRates } from "./resources";

export type { DailyRates };

export type UpgradeQuest = import("./quest-mentions").QuestLinks & { id: number; title: string; description: string; descriptionPl?: string | null; status: string };

/** Minimal notable-citizen shape used in building modals and map display */
export type NotableCitizen = {
  id: number;
  name: string;
  npcRole: string | null;
  description: string | null; descriptionPl?: string | null; gender?: string;
  portrait: string | null;
  concealed: number;
};

export type BuildingWithNpcs = import("./trades").WorkforceBuilding & {
  notables: NotableCitizen[];
  upgradeQuest: UpgradeQuest | null;
};

export type MapSettings = {
  residential?: ReturnType<typeof import("./walkers").residentialPool>;
  walkerCandidates?: Record<string, import("./walkers").WalkerProfile[]>;
  walkerLines?: Record<string, string[]>;
  walkerProfiles?: Record<string, import("./walkers").WalkerProfile>;
  walkers?: import("./walkers").Walker[];
  hiddenBuildings: string[];
  concealedBuildings: string[];
  stormActive: boolean;
  stormMessage: string;
  nightMode: boolean;
};

export type CitySnapshot = {
  city: City;
  buildings: BuildingWithNpcs[];
  gates?: BuildingWithNpcs;
  population: Pick<Population, "healthy" | "injured"> & { exhausted: number };
  dailyRates: DailyRates;
  housing: ReturnType<typeof import("./resources").cityConditions>["housing"];
  moraleModifier: number;
  mapSettings: MapSettings;
};

export type CitizenWithDetails = Citizen & {
  unknownTraits: { slot: number; days: number }[];
  dailyFood: number;
  dailyWage: number;
  buildingName: string | null;
  spouseName: string | null;
  relatives: CitizenRelative[];
};

export type CitizenAssignmentOptions = {
  locations: { id: string; name: string; workers: number; capacity: number; lacksMaterials?: boolean; unavailableReason: string | null }[];
  locked: boolean;
  constructionName: string | null;
};

export type FamilyState = { spouseId: number | null; parentIds: number[]; childIds: number[]; siblingIds: number[] };
export type CitizenRelative = {
  id: number;
  name: string;
  relationship: "spouse" | "parent" | "child" | "sibling";
  label: string;
  deceased: boolean;
  concealed: boolean;
};
