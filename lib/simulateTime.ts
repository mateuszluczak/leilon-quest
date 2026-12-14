import type { Building, Citizen, City } from "./schema";
import { BUILDING_BLUEPRINTS, NEXT_LEVEL, type Level } from "./game-data";
import { addDays } from "./harptos";
import { calculateDailyRates, computeEffectiveMorale, daysBetween } from "./resources";
import { advancePracticeDay, withWorkforce } from "./trades";

export function simulateTime(initial: { city: City; buildings: Building[]; citizens: Citizen[]; fallbackPopulation?: { healthy: number; injured: number } }, toDate: string, firstDayProduction = 100) {
  const city = { ...initial.city };
  const buildings = initial.buildings.map((b) => ({ ...b }));
  const citizens = initial.citizens.map((c) => ({ ...c }));
  const enabled = city.professionsEnabled === 1;
  const hidden = JSON.parse(city.hiddenBuildings) as string[];
  const days = Math.max(0, daysBetween(city.currentDate, toDate));
  const completed: { id: string; name: string; date: string; level: string }[] = [];
  const starting = { gold: city.gold, materials: city.materials, food: city.food };

  function rates(productionPercent = 100) {
    const living = citizens.filter((c) => c.status !== "dead" && c.draft !== 1);
    const total = living.length || (initial.fallbackPopulation?.healthy ?? 0) + (initial.fallbackPopulation?.injured ?? 0);
    const injured = living.length ? living.filter((c) => c.status === "injured").length : initial.fallbackPopulation?.injured ?? 0;
    const active = withWorkforce(buildings.filter((b) => !hidden.includes(b.id)), citizens, enabled);
    const housing = active.reduce((sum, b) => sum + (BUILDING_BLUEPRINTS[b.id]?.[b.level as Level]?.housingCapacity ?? 0), 0);
    const graves = active.reduce((sum, b) => sum + (BUILDING_BLUEPRINTS[b.id]?.[b.level as Level]?.graveCapacity ?? 0), 0);
    const dead = citizens.filter((c) => c.status === "dead" && c.draft !== 1).length;
    const present = total - living.filter((c) => c.away === 1).length;
    const morale = computeEffectiveMorale(city.morale, graves > 0 && dead >= graves, present > housing, {
      buildings: active, injuredCount: injured, gold: city.gold, food: city.food, stormActive: city.stormActive === 1,
    });
    return calculateDailyRates(active, total, 0, injured, morale, productionPercent);
  }
  const initialRates = rates(firstDayProduction);
  const round = (n: number) => Math.round(n * 10000) / 10000;
  for (let day = 0; day < days; day++) {
    const date = addDays(initial.city.currentDate, day);
    const nextDate = addDays(date, 1);
    const daily = day === 0 ? initialRates : rates();
    city.gold = round(city.gold + daily.gold);
    city.materials = round(Math.max(0, city.materials + daily.materials));
    city.food = round(Math.max(0, city.food + daily.food));
    // Credit practice only once per elapsed day, after that day's production.
    if (enabled && date >= (initial.city.experienceThroughDate ?? initial.city.currentDate)) {
      for (const citizen of citizens) advancePracticeDay(citizen, buildings, hidden);
    }
    for (const building of buildings) {
      if (!building.upgradeEndDate || building.upgradeEndDate > nextDate) continue;
      const level = NEXT_LEVEL[building.level as Level];
      const stats = level ? BUILDING_BLUEPRINTS[building.id]?.[level] : null;
      if (level) building.level = level;
      if (stats) Object.assign(building, { goldPerDay: stats.goldPerDay, matsPerDay: stats.matsPerDay, foodPerDay: stats.foodPerDay });
      building.upgradeEndDate = null;
      building.upgradePrevLevel = null;
      building.upgradeBuildersCount = null;
      completed.push({ id: building.id, name: building.name, date: nextDate, level: building.level });
    }
  }
  city.currentDate = toDate;
  if (enabled && days > 0 && toDate > (city.experienceThroughDate ?? "")) city.experienceThroughDate = toDate;
  return {
    city, buildings, citizens, completed, days, rates: initialRates,
    gold: round(city.gold - starting.gold), materials: round(city.materials - starting.materials), food: round(city.food - starting.food),
  };
}
