import type { Building } from "./schema";

// Only present during construction. Separate from the gate post so existing guards
// stay on duty while the walls are being reinforced.
export const PALISADE_PROJECT = "palisade_project";

// The Palisade level lives on the city. Expose a workplace without creating
// a second map location or a separate upgrade path.
export function gatePost(level: number): Building | undefined {
  if (level !== 2 && level !== 3) return;
  return {
    id: "palisade", name: "Palisade Gates", level: `level_${level}`, description: "",
    workers: 0, notableWorkers: 0, wagePerWorker: null, foodPerWorker: null, matsPerWorker: null,
    goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, mapX: 0, mapY: 0, spriteSize: 0, spriteHeight: 0,
    upgradeEndDate: null, upgradePrevLevel: null, upgradeBuildersCount: null, upgradeQuestId: null,
  };
}

export function workplaces(buildings: Building[], level: number) {
  const post = gatePost(level);
  return post && !buildings.some(b => b.id === post.id) ? [...buildings, post] : buildings;
}
