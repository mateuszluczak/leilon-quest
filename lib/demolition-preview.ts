import { isBuildingClosed, townSafety, type Level } from "./game-data";
import { workplaces } from "./gates";
import { canDemolish } from "./project-actions";
import { demolition, plotById, plotLevel, plotProjects, readLand } from "./plots";
import { calculateDailyRates, cityConditions } from "./resources";
import type { Building, City } from "./schema";
import { storageLimit } from "./storage";
import { withWorkforce } from "./trades";
import { foodBudget, type Resident } from "./traits";

// Compare two steady states at today's staffing and date. No day is simulated.
export function demolitionPreview(id:string, town:City, buildings:Building[], residents:Resident[]){
  const land=readLand(town.plotState);
  const plot=id.startsWith("plot-") ? plotById.get(id.slice(5)) : undefined;
  const site=buildings.find(b=>b.id===id);
  if(plot){
    if(plotLevel(plot,land)<=0 || plotProjects(land).some(j=>j.id===plot.id))return null;
    land.levels[plot.id]=0;
  }else if(!site || !canDemolish(site) || JSON.parse(town.hiddenBuildings).includes(id) ||
    JSON.parse(town.concealedBuildings).includes(id))return null;
  const workplace=plot?"farm-"+plot.id:id;
  const living=residents.filter(c=>!c.draft && c.status!=="dead");
  const present=living.filter(c=>!c.away).length;
  const injured=living.filter(c=>c.status==="injured").length;
  const dead=residents.filter(c=>!c.draft && c.status==="dead").length;
  const hidden=new Set<string>(JSON.parse(town.hiddenBuildings));

  function measure(after:boolean){
    const city=after?{...town,plotState:JSON.stringify(land),gold:town.gold-demolition.gold}:town;
    const people=after?residents.map(c=>c.buildingId===workplace?{...c,buildingId:null}:c):residents;
    const sites=workplaces(buildings,city.palisadeLevel,city.plotState)
      .filter(b=>!hidden.has(b.id)&&(!after||b.id!==workplace));
    const active=withWorkforce(sites,people,!!city.professionsEnabled,city.currentDate);
    const {housing,effectiveMorale}=cityConditions(city,active,present,dead,injured);
    const rates=calculateDailyRates(active,living.length,0,injured,effectiveMorale,100,
      people.length?foodBudget(people,active).total:undefined,city.materials,city.plotState);
    const guards=active.find(b=>b.id==="barracks"&&!b.upgradeEndDate);
    const security=townSafety((guards?.level??"ruined") as Level,guards?.workers??0,
      city.palisadeLevel,present,guards?.effectiveWorkers,active.find(b=>b.id==="palisade")?.workers).total;
    return {capacity:housing.capacity,settlers:housing.settlers,graves:housing.graveCapacity,
      unburied:housing.unburied,security,morale:effectiveMorale,
      gold:rates.gold,materials:rates.materials,food:rates.food,wages:rates.wages};
  }
  const building=site&&withWorkforce([site],residents,!!town.professionsEnabled,town.currentDate)[0];
  return {before:measure(false),after:measure(true),assigned:living.filter(c=>c.buildingId===workplace).length,
    storage:id==="warehouse"?storageLimit(buildings):null,
    services:building&&!isBuildingClosed(building)?building.id:null};
}
export type DemolitionPreview=NonNullable<ReturnType<typeof demolitionPreview>>;
