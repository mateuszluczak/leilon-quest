import { daytimeWalkers, residentialPool, walkerCandidates } from "@/lib/walkers";
import { workplaces } from "@/lib/gates";
import { linkQuests } from "@/lib/quest-mentions";
import { roster } from "@/lib/roster";
import { foodBudget } from "@/lib/traits";
import { withWorkforce } from "@/lib/trades";
import { NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { city, buildings, citizens, population, quests } from "@/lib/schema";
import { calculateDailyRates, cityConditions } from "@/lib/resources";
import { canWork, hasWorkingHealth } from "@/lib/names";
import { isDmAuthenticated } from "@/lib/auth";
import type { NotableCitizen } from "@/lib/types";

export async function GET() {
  const cityRow = db.select().from(city).where(eq(city.id, 1)).get();
  if (!cityRow) {
    return NextResponse.json({ error: "City not initialised" }, { status: 500 });
  }

  const isDm = await isDmAuthenticated();

  const residents = roster();
  const allBuildings = withWorkforce(workplaces(db.select().from(buildings).all(), cityRow.palisadeLevel, cityRow.plotState), residents, cityRow.professionsEnabled === 1, cityRow.currentDate);
  const hiddenBuildings = JSON.parse(cityRow.hiddenBuildings ?? "[]") as string[];
  const concealedBuildings = JSON.parse(cityRow.concealedBuildings ?? "[]") as string[];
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
      descriptionPl: c.descriptionPl ?? null,
      gender: c.gender,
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
    notableCount = allCitizens.filter((c) => c.role === "notable" && hasWorkingHealth(c.status)).length;
  } else {
    const pop = db.select().from(population).where(eq(population.id, 1)).get();
    healthy = pop?.healthy ?? 0;
    injured = pop?.injured ?? 0;
    totalPop = healthy + injured;
    notableCount = livingNotables.length;
  }

  const workable = allCitizens.filter((c) => canWork(c)).length;
  const assignedWorkers = allCitizens.filter((c) => c.buildingId !== null && canWork(c)).length;

  const deadCount = residents.filter(c => !c.draft && c.status === "dead").length;
  const awayCount = allCitizens.filter((c) => c.away === 1).length;
  const stormActive = cityRow.stormActive === 1;
  const { housing, moraleModifier, effectiveMorale } = cityConditions(
    cityRow, activeBuildings, totalPop - awayCount, deadCount, injured,
  );

  const baseRates = calculateDailyRates(activeBuildings, totalPop, notableCount, injured, effectiveMorale, 100, residents.length ? foodBudget(residents, activeBuildings).total : undefined, cityRow.materials,cityRow.plotState);
  const dailyRates = {
    ...baseRates,
    working: assignedWorkers,
    freePopulation: Math.max(0, workable - assignedWorkers),
  };

  const mapSettings = {
    hiddenBuildings,
    concealedBuildings,
    walkerCandidates: walkerCandidates(residents, hiddenBuildings, concealedBuildings),
    residential: cityRow.showWalkers ? residentialPool(residents) : undefined,
    ...(cityRow.showWalkers ? daytimeWalkers(residents, hiddenBuildings, concealedBuildings) : { walkers: [] }),
    stormActive,
    stormMessage: cityRow.stormMessage ?? "",
    nightMode: cityRow.nightMode === 1,
  };

  return NextResponse.json({
    city: { ...cityRow, population: totalPop, ...(!isDm && !cityRow.rebuildingVisible ? {rebuildingGoals:null,achievements:"{}"} : {}) },
    buildings: buildingsWithNotables.filter(b => b.id !== "palisade" && !b.id.startsWith("farm-")),
    farms: buildingsWithNotables.filter(b=>b.id.startsWith("farm-")),
    gates: buildingsWithNotables.find(b => b.id === "palisade"),
    population: { healthy, injured, exhausted: allCitizens.filter(c => c.status === "exhausted").length },
    dailyRates,
    housing, moraleModifier,
    mapSettings,
  });
}
