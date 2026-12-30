import { farmSizes, readLand } from "./plots";
import type { Building } from "./schema";

// Only present during construction. Separate from the gate post so existing guards
// stay on duty while the walls are being reinforced.
export const PALISADE_PROJECT = "palisade_project";

// The Palisade level lives on the city. Expose a workplace without creating
// a second map location or a separate upgrade path.
export function gatePost(level: number): Building | undefined {
  if (level !== 2 && level !== 3) return;
  return virtualWorkplace("palisade", "Palisade Gates", `level_${level}`);
}

function virtualWorkplace(id:string, name:string, level:string): Building {
  return {
    id, name, level, description: "",
    workers: 0, notableWorkers: 0, wagePerWorker: null, foodPerWorker: null, matsPerWorker: null,
    goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, mapX: 0, mapY: 0, spriteSize: 0, spriteHeight: 0,
    upgradeEndDate: null, upgradePrevLevel: null, upgradeBuildersCount: null, upgradeQuestId: null,
  };
}

export function farmPosts(plotState?:string|null): Building[] {
  const land=readLand(plotState);
  return Object.entries(land.designs??{}).flatMap(([id,key])=>{
    if (!(land.levels[id]>0) || !(key in farmSizes)) return [];
    return [virtualWorkplace("farm-"+id,"Farm "+id,farmSizes[key as keyof typeof farmSizes])];
  });
}

export function workplaces(buildings: Building[], level: number, plotState?:string|null) {
  const farms=farmPosts(plotState).filter(f=>!buildings.some(b=>b.id===f.id));
  if(farms.length) buildings=[...buildings,...farms];
  const post = gatePost(level);
  return post && !buildings.some(b => b.id === post.id) ? [...buildings, post] : buildings;
}
