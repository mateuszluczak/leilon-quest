import { storageLimit, storeBalance } from "./storage";
import { plotProjects, setProjects } from "./plots";
import { readLand } from "./plots";
import { tierOf } from "./guild";
import { workplaces, PALISADE_PROJECT } from "./gates";
import type { Building, City } from "./schema";
import { NEXT_LEVEL, completedUpgrade, LEVEL_LABEL, nextBuildingLevel, townSafety, type Level } from "./game-data";
import { addDays } from "./harptos";
import { calculateDailyRates, cityConditions, daysBetween } from "./resources";
import { DISCOVERY_DAYS, foodBudget, isWorker, workplaceAccident, TRAITS, type Resident } from "./traits";
import { advancePracticeDay, canPractise, withWorkforce } from "./trades";

export function simulateTime(initial: { city: City; buildings: Building[]; citizens: Resident[]; fallbackPopulation?: { healthy: number; injured: number } }, toDate: string, firstDayProduction = 100) {
  const city = { ...initial.city };
  const land = readLand(city.plotState);
  const buildings = workplaces(initial.buildings, city.palisadeLevel, city.plotState).map((b) => ({ ...b }));
  const citizens = initial.citizens.map((c) => ({ ...c }));
  const enabled = city.professionsEnabled === 1;
  const hidden = JSON.parse(city.hiddenBuildings) as string[];
  const days = Math.max(0, daysBetween(city.currentDate, toDate));
  const completed: { id: string; name: string; date: string; level: string }[] = [];
  const rested: string[] = [];
  const accidents: { date: string; buildingId: string; name: string; concealed: boolean }[] = [];
  const discoveries: { date: string; description: string }[] = [];
  const starting = { gold: city.gold, materials: city.materials, food: city.food };

  function rates(date: string, productionPercent = 100) {
    const living = citizens.filter((c) => c.status !== "dead" && c.draft !== 1);
    const total = living.length || (initial.fallbackPopulation?.healthy ?? 0) + (initial.fallbackPopulation?.injured ?? 0);
    const injured = living.length ? living.filter((c) => c.status === "injured").length : initial.fallbackPopulation?.injured ?? 0;
    const active = withWorkforce(buildings.filter((b) => !hidden.includes(b.id)), citizens, enabled, date);
    const dead = citizens.filter((c) => c.status === "dead" && c.draft !== 1).length;
    const present = total - living.filter((c) => c.away === 1).length;
    const { effectiveMorale: morale } = cityConditions(city, active, present, dead, injured);
    const barracks = active.find(b => b.id === "barracks" && !b.upgradeEndDate);
    const patrol = barracks ? townSafety(barracks.level as Level, barracks.workers, 0, present, barracks.effectiveWorkers).patrol : 0;
    const daily = calculateDailyRates(active, total, 0, injured, morale, productionPercent, citizens.length ? foodBudget(citizens, active).total : undefined, city.materials,city.plotState);
    return { daily, patrol };
  }
  const reports: {date:string; net:number[]; percent:number}[] = [];
  let lastDay: import("./morning").DailyOutput | undefined;
  const initialRates = rates(city.currentDate, firstDayProduction);
  const round = (n: number) => Math.round(n * 10000) / 10000;
  for (let day = 0; day < days; day++) {
    const date = addDays(initial.city.currentDate, day);
    const nextDate = addDays(date, 1);
    const { daily, patrol } = day === 0 ? initialRates : rates(date);
    const before = [city.gold, city.materials, city.food];
    city.lastPatrol = patrol;
    city.gold = round(city.gold + daily.gold);
    city.debtDays = city.gold < 0 ? city.debtDays + 1 : 0;
    city.materials = round(Math.max(0, city.materials + daily.materials));
    // Round before comparing, so using the exact last portion does not trigger hunger.
    const foodBalance = round(city.food + daily.food);
    city.foodShortage = Math.max(0, -foodBalance);
    city.food = Math.max(0, foodBalance);
    const limit = storageLimit(buildings);
    const materials = storeBalance(before[1], city.materials, limit);
    const food = storeBalance(before[2], city.food, limit);
    const lost = { materials:round(city.materials-materials), food:round(city.food-food) };
    city.materials = materials;
    city.food = food;
    const net = [city.gold, city.materials, city.food].map((n,i) => round(n - before[i]));
    const percent = day===0 ? firstDayProduction : 100;
    reports.push({date:nextDate,net,percent});
    if (day === days - 1) {
      lastDay = {
        percent,
        ...(lost.food || lost.materials ? {lost} : {}),
        gross: [daily.gold + daily.wages, daily.materials + daily.materialsUsed, daily.food + daily.foodConsumption].map(round),
        net,
        shortage: city.foodShortage, debt: Math.max(0, -city.gold),
      };
    }
    // A full day without a posting counts as rest, independent of production or training.
    for (const citizen of citizens) {
      if (!citizen.draft && citizen.status === "exhausted" && citizen.buildingId === null) {
        citizen.status = "healthy";
        rested.push(`${citizen.firstName} ${citizen.lastName}`.trim());
      }
    }
    // Credit practice only once per elapsed day, after that day's production.
    if (date >= (initial.city.experienceThroughDate ?? initial.city.currentDate)) {
      // Snapshot the crew before anyone earns XP. Competitive must be independent of row order.
      const supplied = daily.materialsNeeded ? daily.materialsUsed / daily.materialsNeeded : 0;
      const inactive = supplied ? hidden : [...hidden, "barge_yard"];
      const workers = citizens.filter(c => c.buildingId && isWorker(c)).map(c => ({ ...c }));
      for (const citizen of citizens) {
        const crew = workers.filter(c => c.buildingId === citizen.buildingId);
        const share = citizen.buildingId === "barge_yard" ? supplied : 1;
        if (enabled) advancePracticeDay(citizen, buildings, inactive, crew, share, !!land.project);
        const production = (day === 0 ? firstDayProduction : 100) * share;
        if (!production || !citizen.buildingId || !citizen.traits.length) continue;
        const working = citizen.role === "notable"
          ? isWorker(citizen) && buildings.some(b => b.id === citizen.buildingId && !inactive.includes(b.id) && b.level !== "ruined" && !b.upgradeEndDate)
          : canPractise(citizen, buildings, inactive, !!land.project);
        if (!working) continue;
        // Resolve injuries after today's shift, before tomorrow's staffing and morale.
        if (workplaceAccident(citizen, date, production)) {
          accidents.push({ date: nextDate, buildingId: citizen.buildingId,
            name: `${citizen.firstName} ${citizen.lastName}`, concealed: !!citizen.concealed });
          citizen.status = "injured";
          citizen.buildingId = null;
        }
        if (!citizen.traits.some(t => !t.revealed)) continue;
        citizen.traits = citizen.traits.map((trait, slot) => {
          if (trait.revealed) return trait;
          const days = trait.days + 1;
          const revealed = days >= DISCOVERY_DAYS[slot];
          if (revealed && !citizen.concealed) discoveries.push({
            date: nextDate, description: `${citizen.firstName} ${citizen.lastName} revealed a trait: ${TRAITS[trait.id].name}. ${TRAITS[trait.id].effect}`,
          });
          return { ...trait, days, revealed };
        });
      }
    }
    for (const c of citizens) if (c.offDuty) c.offDuty = 0;
    for (const job of plotProjects(land)) {
      if(job.due>nextDate) continue;
      const {id,target,design,variant}=job;
      if(variant)(land.variants??={})[id]=variant;
      if(design)(land.designs??={})[id]=design;
      if(!target){
        for(const c of citizens)if(c.buildingId==="farm-"+id)c.buildingId=null;
        const index=buildings.findIndex(b=>b.id==="farm-"+id);
        if(index>=0)buildings.splice(index,1);
        if(land.designs)delete land.designs[id];
        if(land.variants)delete land.variants[id];
      }
      land.levels[id]=target;
      setProjects(land,plotProjects(land).filter(other=>other.id!==id));
      city.plotState=JSON.stringify(land);
      completed.push({id:"plot-"+id,name:(design?.startsWith("farm")?"Farm ":"Plot ")+id,date:nextDate,level:target?"Level "+target:"cleared land"});
    }
    for (const building of buildings) {
      if (!building.upgradeEndDate || building.upgradeEndDate > nextDate) continue;
      if(building.upgradePrevLevel==="demolition"){
        for(const c of citizens)if(c.buildingId===building.id)c.buildingId=null;
        Object.assign(building,completedUpgrade(building.id,"ruined"),{upgradePrevLevel:"removed",workers:0,notableWorkers:0});
        completed.push({id:building.id,name:building.name,date:nextDate,level:"Ruined"});
        continue;
      }
      // Honour projects started under the previous upgrade rules.
      const level = building.id === "residential" && building.level === "level_3"
        ? "level_4"
        : building.id === "settlers_camp"
          ? NEXT_LEVEL[building.level as Level]
          : nextBuildingLevel(building.id, building.level as Level);
      if (!level) continue;
      if (building.id === PALISADE_PROJECT) city.palisadeLevel = tierOf(level);
      Object.assign(building, completedUpgrade(building.id, level));
      completed.push({ id: building.id, name: building.name, date: nextDate, level: LEVEL_LABEL[building.level as Level] ?? building.level });
    }
  }
  city.currentDate = toDate;
  if (days > 0 && toDate > (city.experienceThroughDate ?? "")) city.experienceThroughDate = toDate;
  return {
    city, buildings: buildings.filter(b => b.id !== PALISADE_PROJECT || b.upgradeEndDate), citizens, completed, discoveries, accidents, rested, days, reports, lastDay, rates: initialRates.daily,
    gold: round(city.gold - starting.gold), materials: round(city.materials - starting.materials), food: round(city.food - starting.food),
  };
}
