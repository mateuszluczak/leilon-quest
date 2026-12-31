import { awaitsPlacement } from "./city-grid";
import { BUILDING_BLUEPRINTS, LEVEL_LABEL, nextBuildingLevel, palisadeUpgrade, type Level } from "./game-data";
import { PALISADE_PROJECT } from "./gates";
import { guildRequirement, levels, tierOf } from "./guild";
import { addDays } from "./harptos";
import { buildingCrew, checkConstruction, constructionCapacity, readLand } from "./plots";
import type { City } from "./schema";
import type { WorkforceBuilding } from "./trades";

export function playerUpgrade(city:City, sites:WorkforceBuilding[], id:string, questComplete:boolean) {
  const hidden:string[]=JSON.parse(city.hiddenBuildings);
  if(hidden.includes(id)||JSON.parse(city.concealedBuildings).includes(id)||id===PALISADE_PROJECT)return null;
  const wall=id==="palisade";
  const site=sites.find(b=>b.id===id);
  if(wall ? sites.some(b=>b.id===PALISADE_PROJECT) : !site||site.upgradeEndDate||awaitsPlacement(site))return null;
  const level=wall?levels[city.palisadeLevel]:site!.level as Level;
  const next=nextBuildingLevel(id,level);
  if(!next)return null;
  const step=wall?palisadeUpgrade(city.palisadeLevel):null;
  const stats=wall?null:BUILDING_BLUEPRINTS[id]?.[level];
  const cost=step?.cost??stats?.upgradeCost;
  const days=step?.days??stats?.upgradeDays;
  if(!cost||!days)return null;
  const required=buildingCrew(id,tierOf(next));
  const guild=sites.find(b=>b.id==="builders_guild"&&!hidden.includes(b.id));
  const capacity=constructionCapacity(city,sites,readLand(city.plotState));
  const blocked=city.locked?"locked":site?.upgradeQuestId&&!questComplete?"quest":
    guildRequirement(id,tierOf(next),tierOf(guild?.level))?"guild":
    checkConstruction(capacity,required,id!=="residential")??
    (city.gold<cost.gold||city.materials<cost.materials?"cost":null);
  return {blocked,level,name:wall?"Palisade":site!.name,target:step?.name??LEVEL_LABEL[next],
    quote:{id,next,required,due:addDays(city.currentDate,days),gold:cost.gold,materials:cost.materials}};
}
