import type { Building, City } from "./schema";
import { BUILDING_BLUEPRINTS, NEXT_LEVEL, type Level } from "./game-data";
import { addDays } from "./harptos";
import { calculateDailyRates, computeEffectiveMorale, daysBetween } from "./resources";
import { DISCOVERY_DAYS, foodBudget, isWorker, workplaceAccident, TRAITS, type Resident } from "./traits";
import { advancePracticeDay, canPractise, withWorkforce } from "./trades";

export function simulateTime(initial: { city: City; buildings: Building[]; citizens: Resident[]; fallbackPopulation?: { healthy: number; injured: number } }, toDate: string, firstDayProduction = 100) {
  const city = { ...initial.city };
  const buildings = initial.buildings.map((b) => ({ ...b }));
  const citizens = initial.citizens.map((c) => ({ ...c }));
  const enabled = city.professionsEnabled === 1;
  const hidden = JSON.parse(city.hiddenBuildings) as string[];
  const days = Math.max(0, daysBetween(city.currentDate, toDate));
  const completed: { id: string; name: string; date: string; level: string }[] = [];
  const accidents: { date: string; buildingId: string; name: string; concealed: boolean }[] = [];
  const discoveries: { date: string; description: string }[] = [];
  const starting = { gold: city.gold, materials: city.materials, food: city.food };

  function rates(date: string, productionPercent = 100) {
    const living = citizens.filter((c) => c.status !== "dead" && c.draft !== 1);
    const total = living.length || (initial.fallbackPopulation?.healthy ?? 0) + (initial.fallbackPopulation?.injured ?? 0);
    const injured = living.length ? living.filter((c) => c.status === "injured").length : initial.fallbackPopulation?.injured ?? 0;
    const active = withWorkforce(buildings.filter((b) => !hidden.includes(b.id)), citizens, enabled, date);
    const housing = active.reduce((sum, b) => sum + (BUILDING_BLUEPRINTS[b.id]?.[b.level as Level]?.housingCapacity ?? 0), 0);
    const graves = active.reduce((sum, b) => sum + (BUILDING_BLUEPRINTS[b.id]?.[b.level as Level]?.graveCapacity ?? 0), 0);
    const dead = citizens.filter((c) => c.status === "dead" && c.draft !== 1).length;
    const present = total - living.filter((c) => c.away === 1).length;
    const morale = computeEffectiveMorale(city.morale, graves > 0 && dead >= graves, present > housing, {
      buildings: active, injuredCount: injured, gold: city.gold, food: city.food, stormActive: city.stormActive === 1,
    });
    return calculateDailyRates(active, total, 0, injured, morale, productionPercent, citizens.length ? foodBudget(citizens, active).total : undefined);
  }
  const initialRates = rates(city.currentDate, firstDayProduction);
  const round = (n: number) => Math.round(n * 10000) / 10000;
  for (let day = 0; day < days; day++) {
    const date = addDays(initial.city.currentDate, day);
    const nextDate = addDays(date, 1);
    const daily = day === 0 ? initialRates : rates(date);
    city.gold = round(city.gold + daily.gold);
    city.materials = round(Math.max(0, city.materials + daily.materials));
    city.food = round(Math.max(0, city.food + daily.food));
    // Credit practice only once per elapsed day, after that day's production.
    if (date >= (initial.city.experienceThroughDate ?? initial.city.currentDate)) {
      // Snapshot the crew before anyone earns XP. Competitive must be independent of row order.
      const workers = citizens.filter(c => c.buildingId && isWorker(c)).map(c => ({ ...c }));
      for (const citizen of citizens) {
        const crew = workers.filter(c => c.buildingId === citizen.buildingId);
        if (enabled) advancePracticeDay(citizen, buildings, hidden, crew);
        const production = day === 0 ? firstDayProduction : 100;
        if (!production || !citizen.buildingId || !citizen.traits.length) continue;
        const working = citizen.role === "notable"
          ? isWorker(citizen) && buildings.some(b => b.id === citizen.buildingId && !hidden.includes(b.id) && b.level !== "ruined" && !b.upgradeEndDate)
          : canPractise(citizen, buildings, hidden);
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
  if (days > 0 && toDate > (city.experienceThroughDate ?? "")) city.experienceThroughDate = toDate;
  return {
    city, buildings, citizens, completed, discoveries, accidents, days, rates: initialRates,
    gold: round(city.gold - starting.gold), materials: round(city.materials - starting.materials), food: round(city.food - starting.food),
  };
}
