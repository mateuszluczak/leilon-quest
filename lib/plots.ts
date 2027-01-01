import {siteSize,originalHouseArea,vacantHomes,type District,cityGrid,awaitsPlacement,plotsOnLand,mapRatio} from "./city-grid";
export {mapRatio} from "./city-grid";
import { BUILDING_BLUEPRINTS, homeStep, homes } from "./game-data";
import { tierOf } from "./guild";
import { addDays } from "./harptos";
import type { City } from "./schema";
import type { WorkforceBuilding } from "./trades";

// Stable parcel numbers. The terrain is an atlas traced at 1800px wide.
// Keep individual outlines, particularly where roofs share a boundary.
export type Plot = { id: string; zone: District; original: "house"|"ruin"|"empty"; x:number; y:number; w:number; h:number; outline:string };
function plot(id:string, zone:District, original: Plot["original"], points:string): Plot {
  const vertices=points.split(" ").map(p=>p.split(",").map(Number));
  const xs=vertices.map(p=>p[0]), ys=vertices.map(p=>p[1]);
  const x=Math.min(...xs), y=Math.min(...ys);
  const w=Math.max(...xs)-x,h=Math.max(...ys)-y;
  return {id,zone,original,x,y,w,h,outline:vertices.map(([a,b])=>`${100*(a-x)/w}% ${100*(b-y)/h}%`).join(",")};
}
const centre="Town Centre", port="Waterfront";
const house=(id:string,z:District,p:string)=>plot(id,z,"house",p);
const ruin=(id:string,z:District,p:string)=>plot(id,z,"ruin",p);
function lot(id:string,z:District,x:number,y:number,w:number){
  return plot(id,z,"empty",`${x-w},${y} ${x},${y-w*.52} ${x+w},${y} ${x},${y+w*.52}`);
}
export const plots=[
  house("01",centre,"574,326 599,311 600,294 612,292 617,298 638,302 676,331 669,358 631,382 578,353"),
  house("02",centre,"780,347 795,339 798,327 809,327 856,290 868,285 883,330 875,353 825,389 784,371"),
  house("03",centre,"849,432 882,414 882,398 886,389 893,399 893,408 920,396 934,426 931,436 937,438 936,461 923,471 905,479 887,470 861,465 849,458"),
  house("04",centre,"1138,288 1148,251 1156,253 1156,240 1165,240 1166,254 1185,259 1195,250 1203,263 1228,270 1239,278 1240,306 1227,317 1194,322 1166,316 1165,309 1141,304"),
  house("05",centre,"1241,300 1252,269 1276,278 1276,271 1286,272 1287,286 1308,303 1301,305 1301,333 1281,343 1247,323"),
  house("06",centre,"1364,346 1379,295 1428,319 1444,341 1436,361 1404,379"),
  house("07",centre,"1447,391 1465,349 1483,356 1487,349 1539,393 1549,408 1535,434 1502,445 1450,410"),
  house("08",centre,"1472,465 1528,429 1559,438 1563,455 1579,473 1574,508 1551,518 1476,498"),
  house("09",centre,"1112,562 1134,546 1193,513 1208,545 1207,572 1203,592 1168,609 1144,606 1116,591 1115,565"),
  house("10",centre,"1169,517 1194,501 1194,490 1202,489 1203,493 1211,486 1267,523 1264,554 1227,574 1205,561 1205,544 1192,515 1172,526"),
  house("11",centre,"1143,663 1164,639 1196,619 1210,653 1206,684 1184,699 1148,681"),
  house("12",port,"528,527 539,505 540,482 549,481 551,494 597,515 594,546 596,552 560,573 527,554 532,529"),
  house("13",port,"728,679 745,636 778,653 779,639 792,639 792,661 820,682 817,696 812,700 813,722 795,736 778,728 778,707 732,690"),
  house("14",port,"912,800 921,777 922,759 931,757 933,771 974,788 973,819 974,825 942,842 909,819"),
  house("15",port,"977,770 994,745 997,746 998,739 1007,740 1008,744 1071,778 1069,802 1029,833 1003,820 1004,810 978,793"),
  house("16",port,"1212,888 1225,847 1255,809 1298,826 1325,809 1359,859 1341,889 1229,900"),
  ruin("17",centre,"623,381 635,376 665,356 679,368 687,362 699,376 712,373 718,381 714,404 696,403 682,414 658,415 634,405 622,393"),
  ruin("18",centre,"866,290 875,269 891,279 910,268 920,287 915,292 914,305 903,319 887,326 872,316 872,305"),
  ruin("19",centre,"906,319 912,302 919,291 928,296 933,282 944,293 957,291 963,299 973,313 983,302 990,311 987,333 962,330 937,343 910,337"),
  ruin("20",centre,"789,473 799,470 812,453 825,463 833,449 845,445 853,452 873,463 874,482 866,492 856,500 848,515 835,518 811,511 790,493"),
  ruin("21",centre,"848,513 859,495 865,493 865,486 876,467 880,458 888,459 896,468 921,481 923,488 934,495 927,505 927,516 918,523 904,534 877,545 851,534"),
  ruin("22",centre,"874,561 880,541 899,533 912,534 922,520 931,514 947,525 963,537 978,558 936,583 923,587 888,570"),
  ruin("23",centre,"1001,279 1012,271 1009,265 1017,256 1048,236 1060,234 1071,250 1072,257 1099,270 1095,298 1071,308 1040,317 1002,296"),
  ruin("24",centre,"1175,340 1181,323 1189,321 1201,310 1210,311 1214,302 1232,316 1242,305 1257,329 1268,320 1268,351 1244,351 1216,362 1193,356"),
  ruin("25",centre,"942,521 952,512 946,502 960,478 979,489 996,478 1007,497 1013,514 980,537 952,530"),
  ruin("26",centre,"991,472 1002,461 1003,454 1012,444 1046,427 1057,432 1068,448 1092,463 1090,494 1062,500 1025,514 1002,496 995,488"),
  ruin("27",centre,"1247,501 1256,485 1260,483 1258,479 1269,472 1279,478 1284,479 1301,489 1302,495 1310,501 1306,507 1306,522 1265,538 1263,524 1248,516"),
  ruin("28",centre,"1295,373 1305,365 1306,359 1312,349 1347,329 1355,330 1371,353 1391,364 1390,393 1360,402 1322,411 1296,386"),
  ruin("29",port,"653,615 674,602 674,589 685,588 686,600 695,604 694,598 701,590 723,575 729,615 734,622 727,630 727,651 719,654 712,667 687,671 661,656 658,637 655,633"),
  ruin("30",port,"1015,929 1017,905 1031,905 1038,894 1045,894 1056,884 1069,885 1072,873 1090,890 1096,896 1105,883 1130,920 1148,900 1149,944 1114,944 1085,959 1048,955"),
  ...plotsOnLand.map(({id,zone,cell})=>lot(id,zone,cell.x/mapRatio,cell.y/mapRatio,34)),
];
export function placed(land:Land){
  return [...Object.keys(land.levels),...plotProjects(land).map(p=>p.id)];
}
export const rebuildNames={
  fishery:["Przystań rybacka","Fishery"],market:["Rynek","Market"],tavern:["Tawerna","Tavern"],
  temple:["Świątynia Lathandera","Temple of Lathander"],tower_of_talivar:["Wieża Talivara","Tower of Talivar"],
  smithy:["Kuźnia","Smithy"],barracks:["Koszary","Barracks"],graveyard:["Cmentarz","Graveyard"],
  lumberyard:["Tartak","Lumberyard"],pinchwit_farm:["Farma Pinchwita","Pinchwit Farm"],
  builders_guild:["Gildia Budowniczych","Builders’ Guild"],residential:["Duży dom","Large house"],
  aubreys_shoppe:["Sklep Aubrey","Aubrey’s Shoppe"],warehouse:["Magazyn","Warehouse"],
} satisfies Record<string,[string,string]>;
type Rebuild=keyof typeof rebuildNames;
function rebuildSpec(id:Rebuild){
  const step=BUILDING_BLUEPRINTS[id].ruined;
  return {size:siteSize(id),beds:step.housingCapacity,food:0,...step.upgradeCost!,days:step.upgradeDays};
}
const rebuilds=Object.fromEntries((Object.keys(rebuildNames) as Rebuild[]).map(id=>[id,rebuildSpec(id)])) as Record<Rebuild,ReturnType<typeof rebuildSpec>>;
export function strategicId(key:string){
  return key==="yard"?"barge_yard":Object.hasOwn(rebuildNames,key)?key:null;
}
export const designs={
  ...rebuilds,
  house:homeStep("house",1),
  houseM:homeStep("houseM",1),
  houseL:homeStep("houseL",1),
  farm:{size:[4,6] as const,beds:0,food:2,gold:90,materials:45,days:3},
  farmM:{size:[5,7] as const,beds:0,food:5,gold:150,materials:75,days:4},
  farmL:{size:[6,9] as const,beds:0,food:9,gold:240,materials:120,days:5},
  yard:{size:[6,6] as const,beds:0,food:0,...BUILDING_BLUEPRINTS.barge_yard.ruined.upgradeCost!,days:BUILDING_BLUEPRINTS.barge_yard.ruined.upgradeDays},
};
export type Design=keyof typeof designs;
export function designAt(land:Land,id:string):Design{
  const area=originalHouseArea(id);
  if(area && Number(id)<=16) return area<=14 ? "house" : area<28 ? "houseM" : "houseL";
  return plotProjects(land).find(p=>p.id===id)?.design??land.designs?.[id]??"house";
}
export function lotGrid(buildings:Parameters<typeof cityGrid>[0],land:Land,design:Design){
  const ids=placed(land);
  const cleared=ids.filter(id=>land.levels[id]===0 && !plotProjects(land).some(p=>p.id===id));
  return cityGrid(buildings,ids,designs[design].size,Object.fromEntries(ids.map(id=>[id,designs[designAt(land,id)].size])),cleared,(design==="yard"||design==="fishery")?"waterfront":designs[design].food>0?"outside":false);
}
export const farmSizes = {farm:"level_1",farmM:"level_2",farmL:"level_3"} as const;
export interface Land {
  variants?:Record<string,string>;
  designs?:Record<string,Design>;
  base:number;
  levels:Record<string,number>; // -1 rubble, 0 cleared, 1–3 house
  // Keep the first project in the original save slot for existing towns.
  project?: PlotProject;
  otherProjects?: PlotProject[];
}
export type PlotProject = {salvage?:number;id:string; target:number; due:string; design?:Design; variant?:string};

export function plotProjects(land: Land) {
  return land.project ? [land.project, ...(land.otherProjects ?? [])] : [];
}

export function setProjects(land: Land, jobs: PlotProject[]) {
  land.project = jobs[0];
  if (jobs.length > 1) land.otherProjects = jobs.slice(1);
  else delete land.otherProjects;
}

export function finishPlot(land:Land,{id,target,variant,design}:PlotProject) {
  if(variant)(land.variants??={})[id]=variant;
  if(design)(land.designs??={})[id]=design;
  if(!target){
    delete land.designs?.[id];
    delete land.variants?.[id];
  }
  land.levels[id]=target;
  setProjects(land,plotProjects(land).filter(other=>other.id!==id));
}

export function plotCrew(design: Design, target = 1):number {
  if (!target) return 2;
  if(design in rebuildNames)return buildingCrew(design,1);
  return {house:3, houseM:5, houseL:7, farm:4, farmM:6, farmL:8, yard:6}[design as Exclude<Design,Rebuild>];
}

export function buildingCrew(id: string, target: number) {
  if (id === "builders_guild" && target === 1) return 0;
  if (id === "residential") return plotCrew("houseL");
  if (id === "palisade" || id === "palisade_project") return [0,8,10,15][target];
  return [0,6,9,12][target];
}

export function constructionCapacity(town: Pick<City,"hiddenBuildings">, sites: (Pick<Site,"id"|"level"|"workers"|"effectiveWorkers"|"upgradeEndDate">&{upgradePrevLevel?:string|null})[], land: Land) {
  const guild = sites.find(b=>b.id==="builders_guild");
  const tier = JSON.parse(town.hiddenBuildings).includes("builders_guild") ? 0 : tierOf(guild?.level);
  const strength = tier && guild ? guild.effectiveWorkers ?? guild.workers : 0;
  const active = sites.filter(b=>b.upgradeEndDate);
  const jobs = plotProjects(land);
  const used = active.reduce((n,b)=>n+(b.upgradePrevLevel==="demolition"?2:buildingCrew(b.id,tierOf(b.level)+1)),0)
    + jobs.reduce((n,p)=>n+plotCrew(designAt(land,p.id),p.target),0);
  return {
    strength, used, free: Math.max(0, strength-used),
    running: active.length+jobs.length, limit: Math.max(1,tier),
    strategic: active.filter(b=>b.id!=="residential").length, strategicLimit: tier>=3 ? 2 : 1,
  };
}

export type Capacity = ReturnType<typeof constructionCapacity>;
export function constructionLimit(cap: Capacity, strategic: boolean) {
  if (cap.running>=cap.limit) return "busy";
  if (strategic && cap.strategic>=cap.strategicLimit) return "strategic";
  return null;
}
export function checkConstruction(cap: Capacity, required: number, strategic: boolean) {
  const limit = constructionLimit(cap, strategic);
  if (limit) return limit;
  if (cap.free+1e-8<required) return "crew";
  return null;
}

export function limitMessage(reason:"busy"|"strategic", cap:Capacity, pl:boolean) {
  const title = reason==="busy"
    ? (pl?"Osiągnięto limit równoległych budów.":"Concurrent construction limit reached.")
    : (pl?"Osiągnięto limit równoległych budów strategicznych.":"Concurrent strategic construction limit reached.");
  if(cap.limit>=3) return title+" "+(pl?"Poczekaj na zakończenie trwających prac.":"Wait for ongoing work to finish.");
  return title+" "+(pl?"Rozbuduj Gildię Budowniczych, aby zwiększyć limit.":"Upgrade the Builders' Guild to increase the limit.");
}

export function constructionSummary(c: Capacity, pl: boolean) {
  const fmt = (n:number)=>n.toLocaleString(pl?"pl-PL":"en-US",{maximumFractionDigits:1});
  return (pl?"Dostępna siła robocza":"Available workforce")+" "+fmt(c.free)+"/"+fmt(c.strength)
    +" · "+(pl?"Budowy":"Projects")+" "+c.running+"/"+c.limit
    +" · "+(pl?"Strategiczne":"Strategic")+" "+c.strategic+"/"+c.strategicLimit;
}
export function readLand(value?:string|null):Land {
  return value ? JSON.parse(value) : {base:0,levels:{}};
}
export function plotLevel(p:Plot,land:Land) {
  if(vacantHomes.has(p.id) && !land.levels[p.id] && !plotProjects(land).some(job=>job.id===p.id)) return 0;
  return land.levels[p.id] ?? (p.original==="ruin"?-1:p.original==="house"?1:0);
}
export const plotById = new Map(plots.map(p=>[p.id,p]));
const originalHouses = plots.filter(p => p.original === "house");

export function blockCapacity(level: string) {
  return BUILDING_BLUEPRINTS.residential[level]?.housingCapacity??0;
}

export function beds(p: Plot, land: Land, level = plotLevel(p, land)) {
  const key=designAt(land,p.id);
  return level>0 && key in homes ? homeStep(key as keyof typeof homes,level).beds : 0;
}

export function plotBeds(land: Land) {
  let total = originalHouses.reduce((sum,p)=>sum+beds(p,land),0);
  for(const key of Object.keys(land.levels)){
    const site=plotById.get(key);
    if(site && site.original!=="house")total+=beds(site,land);
  }
  return total;
}

export const ruinDemolition = {gold:0,materials:0,days:1};
export const demolition = {gold:5, materials:0, days:1};

type Site = Pick<WorkforceBuilding, "mapX" | "mapY" | "spriteSize" | "spriteHeight" | "id" | "level" | "upgradeEndDate" | "workers"> & {effectiveWorkers?: number};

export function planPlot(p: Plot, land: Land, town: City, buildings: Site[], design:Design="house", clear=false) {
  if(clear && (plotLevel(p,land)<=0 || design!=="house"))return null;
  const target = clear?0:plotLevel(p, land) + 1;
  if(target>3 || (p.original!=="empty" && target===1))return null;
  const yard=strategicId(design);
  if(design!=="house" && (p.original!=="empty" || target!==1))return null;
  if(!clear&&designs[designAt(land,p.id)].food)return null;
  if(yard && (p.original!=="empty" || target!==1 || !buildings.some(b=>b.id===yard&&awaitsPlacement(b)) ||
    JSON.parse(town.concealedBuildings).includes(yard)))return null;
  const existing=designAt(land,p.id);
  const project = target===0 ? (plotLevel(p,land)<0?ruinDemolition:demolition) : target===1 ? designs[design]
    : existing in homes ? homeStep(existing as keyof typeof homes,target) : null;
  if (!project) return null;
  const guild = buildings.find(b => b.id === "builders_guild");
  const guildTier = JSON.parse(town.hiddenBuildings).includes("builders_guild") ? 0 : tierOf(guild?.level);
  if (plotProjects(land).some(job=>job.id===p.id)) return null;
  const required = plotCrew(target===1 ? design : designAt(land,p.id),target);
  const {gold,materials,days} = project;
  const cost = {gold,materials};
  const reason = checkConstruction(constructionCapacity(town,buildings,land),required,!!yard&&yard!=="residential");
  const unavailable = p.original==="empty" && target===1 && !lotGrid(buildings,land,design).free.some(s=>s.id===p.id);
  const blocked = town.locked ? "locked"
    : unavailable ? "changed"
    : yard!=="builders_guild" && guildTier < Math.max(1, target) ? "guild"
    : reason ? reason
    : town.gold < cost.gold || town.materials < cost.materials ? "cost"
    : null;
  return {target, required, ...cost, days, due: addDays(town.currentDate, days), blocked};
}
