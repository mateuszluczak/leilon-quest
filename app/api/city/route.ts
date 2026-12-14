import { linkQuests } from "@/lib/quest-mentions";
import { roster } from "@/lib/roster";
import { foodBudget } from "@/lib/traits";
import { withWorkforce } from "@/lib/trades";
import { NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { city, buildings, citizens, population, quests } from "@/lib/schema";
import { calculateDailyRates, computeEffectiveMorale } from "@/lib/resources";
import { BUILDING_BLUEPRINTS, type Level } from "@/lib/game-data";
import { canWork } from "@/lib/names";
import { isDmAuthenticated } from "@/lib/auth";
import type { NotableCitizen } from "@/lib/types";

export async function GET() {
  const cityRow = db.select().from(city).where(eq(city.id, 1)).get();
  if (!cityRow) {
    return NextResponse.json({ error: "City not initialised" }, { status: 500 });
  }

  const isDm = await isDmAuthenticated();

  const residents = roster();
  const allBuildings = withWorkforce(db.select().from(buildings).all(), residents, cityRow.professionsEnabled === 1, cityRow.currentDate);
  const hiddenBuildings = JSON.parse(cityRow.hiddenBuildings ?? "[]") as string[];
  const activeBuildings = allBuildings.filter((b) => !hiddenBuildings.includes(b.id));
  const allQuests = linkQuests(db.select().from(quests).all(), residents, isDm);

  // Notable citizens (alive, assigned to a building) replace the old npcs table
  const livingNotables = db
    .select()
    .from(citizens)
    .where(and(eq(citizens.role, "notable"), ne(citizens.status, "dead")))
    .all()
    .filter((c) => isDm || c.draft !== 1);

  const notablesByBuilding = new Map<string, NotableCitizen[]>();
  for (const c of livingNotables) {
    if (!c.buildingId || c.away) continue;
    if (!notablesByBuilding.has(c.buildingId)) notablesByBuilding.set(c.buildingId, []);
    notablesByBuilding.get(c.buildingId)!.push({
      id: c.id,
      name: `${c.firstName} ${c.lastName}`,
      npcRole: c.npcRole ?? null,
      description: c.description ?? null,
      portrait: c.portrait ?? null,
      concealed: c.concealed,
    });
  }

  const buildingsWithNotables = allBuildings.map((b) => ({
    ...b,
    notables: notablesByBuilding.get(b.id) ?? [],
    upgradeQuest: b.upgradeQuestId
      ? (allQuests.find((q) => q.id === b.upgradeQuestId) ?? null)
      : null,
  }));

  // Derive population counts from citizens table — drafts don't count toward player-facing stats.
  const allCitizens = residents.filter(c => !c.draft && c.status !== "dead");
  let healthy: number;
  let injured: number;
  let totalPop: number;
  let notableCount: number;

  if (allCitizens.length > 0) {
    healthy = allCitizens.filter((c) => c.status === "healthy").length;
    injured = allCitizens.filter((c) => c.status === "injured").length;
    totalPop = allCitizens.length;
    notableCount = allCitizens.filter((c) => c.role === "notable" && c.status === "healthy").length;
  } else {
    const pop = db.select().from(population).where(eq(population.id, 1)).get();
    healthy = pop?.healthy ?? 0;
    injured = pop?.injured ?? 0;
    totalPop = healthy + injured;
    notableCount = livingNotables.length;
  }

  const workable = allCitizens.filter((c) => canWork(c)).length;
  const assignedWorkers = allCitizens.filter((c) => c.buildingId !== null && canWork(c)).length;

  const housingCapacity = activeBuildings.reduce((sum, b) => {
    const bp = BUILDING_BLUEPRINTS[b.id];
    return sum + (bp ? (bp[b.level as Level]?.housingCapacity ?? 0) : 0);
  }, 0);
  const graveCapacity = activeBuildings.reduce((sum, b) => {
    const bp = BUILDING_BLUEPRINTS[b.id];
    return sum + (bp ? (bp[b.level as Level]?.graveCapacity ?? 0) : 0);
  }, 0);
  const deadCount = residents.filter(c => !c.draft && c.status === "dead").length;
  const graveyardFull = graveCapacity > 0 && deadCount >= graveCapacity;
  const awayCount = allCitizens.filter((c) => c.away === 1).length;
  const settlers = Math.max(0, (totalPop - awayCount) - housingCapacity);
  const stormActive = cityRow.stormActive === 1;
  const effectiveMorale = computeEffectiveMorale(cityRow.morale, graveyardFull, settlers > 0, {
    buildings: activeBuildings,
    injuredCount: injured,
    gold: cityRow.gold,
    food: cityRow.food,
    stormActive,
  });

  const baseRates = calculateDailyRates(activeBuildings, totalPop, notableCount, injured, effectiveMorale, 100, residents.length ? foodBudget(residents, activeBuildings).total : undefined);
  const dailyRates = {
    ...baseRates,
    working: assignedWorkers,
    freePopulation: Math.max(0, workable - assignedWorkers),
  };

  const mapSettings = {
    hiddenBuildings,
    concealedBuildings: JSON.parse(cityRow.concealedBuildings ?? "[]") as string[],
    stormActive,
    stormMessage: cityRow.stormMessage ?? "",
    nightMode: cityRow.nightMode === 1,
  };

  return NextResponse.json({
    city: { ...cityRow, population: totalPop },
    buildings: buildingsWithNotables,
    population: { healthy, injured },
    dailyRates,
    housing: { capacity: housingCapacity, settlers, graveCapacity, graveyardFull },
    mapSettings,
  });
}
