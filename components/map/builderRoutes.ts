import type { District } from "@/lib/city-grid";
import type { Building } from "@/lib/schema";

export type Point = [number, number];
type Site = Pick<Building, "mapX" | "mapY" | "spriteSize" | "spriteHeight">;

// Road junctions in the 1500px terrain preview. Branches share their parent
// junction, so the entrance closest to either building can change in the editor.
const roads: Point[][] = [];
function branch(parent: Point[], ...points: Point[]) {
  let path = parent;
  for (const point of points) {
    path = [...path, point];
    roads.push(path);
  }
  return path;
}
const square = branch([], [1195,410]);
const north = branch(square,[1160,406],[1115,379],[1073,351],[990,303],[946,284],[897,295],[846,305]);
const northGate = branch(north,[818,248],[821,203],[876,176],[876,135]);
// Approach the graveyard on the west side of its scaffolding, by the gap in the wall.
branch(northGate,[971,104],[1085,103],[1195,118],[1256,196],[1285,246]);
branch(north,[852,348],[887,373],[920,396]);
branch(north,[812,232],[770,215],[705,232],[647,256],[615,290]);
// The blue roof chimney occludes this lane at (740,337).
export const forgeLane: Point[] = [[819,298],[801,296],[781,303],[759,320],
  [740,337],[725,344],[706,355]];
branch(north,[837,328],[835,363],[805,375]);
const barracks = branch(north,...forgeLane,[665,385],[623,392]);
const westGate = branch(barracks,[576,376],[510,325],[450,280],[410,241],[368,211]);
branch(westGate,[340,236],[312,260],[295,312],[240,320]);
branch(westGate,[362,174],[461,151],[560,127],[590,142]);
const quay = branch(barracks,[588,424],[559,482],[531,508],[531,539],[563,561],[599,579],[646,608],[674,632],[712,657],[749,686]);
branch(quay,[779,706]);
branch(quay,[791,694],[818,665],[852,689],[902,714],[955,727]);
const supplies = branch(square,[1224,430],[1266,450],[1295,434]);
branch(square,[1169,432],[1120,440]);
branch(square,[1203,422],[1257,450],[1280,508],[1289,545],[1250,599],[1210,618],[1145,603]);
const temple = branch(square,[1150,442],[1090,460],[1040,480],[996,514],[920,556]);
branch(temple,[882,553]);
branch(temple,[978,589],[1021,605],[1045,614],[1110,630],[1190,640],[1250,665],[1325,694],[1310,740],[1230,784],[1180,847],[1160,901],[1177,939]);

// Do not snap an exterior site to a closer road on the wrong side of a wall.
// Each path shares actual junction objects with the road to the Guild.
const insideRoads = roads.filter(path=>!path.includes(northGate[northGate.length-1]) &&
  !path.includes(westGate[westGate.length-2]) && !path.some(([x,y])=>x===1325 && y===694));
const southExit:Point[]=[...barracks,[576,376],[510,325],[464,303],[428,273],[398,248],[368,211]];
const northExit:Point[]=[...square,[1203,422],[1257,450],[1280,508],[1289,545],[1250,599],[1230,646],[1281,680],[1332,737]];
const soulsExit:Point[]=[...square,[1160,406],[1118,379],[1160,326],[1210,286],[1247,250],[1270,216]];
function exitRoads(prefix:Point[],...arms:Point[][]) {
  return [prefix,...arms.flatMap(arm=>arm.map((_,i)=>prefix.concat(arm.slice(0,i+1))))];
}
const outskirts:Partial<Record<District,Point[][]>>={
  "South Gate":exitRoads(southExit,[[340,236],[312,260],[295,312],[240,320],[169,306]],
    [[362,174],[461,151],[560,105],[654,97],[740,120],[817,111]]),
  "North Gate":exitRoads(northExit,[[1370,784],[1420,860],[1300,875],[1220,880],[1110,919],[993,937]],
    [[1376,694],[1420,645],[1440,564]]),
  "Beyond the Gate of Souls":exitRoads(soulsExit,[[1200,164],[1120,150]],[[1330,174],[1410,224],[1445,337],[1445,443]]),
};
function nearest(x: number, y: number, network=roads) {
  function distance(path: Point[]) {
    const [px, py] = path[path.length - 1];
    return Math.hypot(px - x, py - y);
  }
  return network.reduce((best, path) => distance(path) < distance(best) ? path : best);
}

function entrance(site: Site,network=roads) {
  return nearest((site.mapX + site.spriteSize / 2) * 1500 / 4096,
    (site.mapY + (site.spriteHeight || site.spriteSize) * 0.95) * 1500 / 4096,network);
}

export function builderRoute(guild: Site, site: Site | null, wallX: number, wallY: number, wallLevel=0, district:District="Town Centre") {
  const network=wallLevel>=1 ? insideRoads : roads;
  const start = entrance(guild,network);
  const exterior=wallLevel>=1 ? outskirts[district] : undefined;
  let end = site ? entrance(site,exterior??network) : nearest(wallX * 1500 / 4096, wallY * 1500 / 4096,network);
  if(site && exterior){
    const target:Point=[(site.mapX+site.spriteSize/2)*1500/4096,
      (site.mapY+(site.spriteHeight||site.spriteSize)*.85)*1500/4096];
    const [x,y]=end[end.length-1];
    if(Math.hypot(x-target[0],y-target[1])>15)end=[...end,target];
  }
  // For work on the Guild itself, carry supplies from the adjacent road.
  if (start === end) return start === square ? supplies : start.slice(-3).reverse();
  if (start === square) return end;
  let common = 0;
  while (start[common] === end[common]) common++;
  return [...start.slice(common - 1).reverse(), ...end.slice(common)];
}

// Give each site a runner first, then fill the largest remaining share.
export function splitRunners(weights: number[], count: number) {
  const total = weights.reduce((sum,w)=>sum+w,0);
  const runners = weights.map(()=>0);
  if (!total) return runners;
  for(let i=0;i<count;i++){
    const priority = weights.map((w,j)=>runners[j]===0 ? count+w : count*w/total-runners[j]);
    runners[priority.indexOf(Math.max(...priority))]++;
  }
  return runners;
}
