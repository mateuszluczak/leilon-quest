import { withWorkforce } from "@/lib/trades";
import { redirect } from "next/navigation";
import { eq, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { buildings, citizens, city, population, quests } from "@/lib/schema";
import type { CitySnapshot } from "@/lib/types";
import { calculateDailyRates, computeEffectiveMorale } from "@/lib/resources";
import { BUILDING_BLUEPRINTS, type Level } from "@/lib/game-data";
import { canWork } from "@/lib/names";
import { isPlayerAuthenticated } from "@/lib/auth";
import CityView from "@/components/map/CityView";

export const dynamic = "force-dynamic";

export default async function PlayerPage() {
  const cityRow = db.select().from(city).where(eq(city.id, 1)).get();

  // Only require login if a player password has been set
  if (cityRow?.playerPassword) {
    const authed = await isPlayerAuthenticated();
    if (!authed) redirect("/login");
  }

  if (!cityRow) {
    return (
      <main className="flex h-screen items-center justify-center bg-stone-950 text-stone-400">
        City not initialised. Run:{" "}
        <code className="ml-2 text-amber-400">npm run db:seed</code>
      </main>
    );
  }

  const allBuildings = withWorkforce(db.select().from(buildings).all(), db.select().from(citizens).all(), cityRow.professionsEnabled === 1);
  const hiddenBuildings = JSON.parse(cityRow.hiddenBuildings ?? "[]") as string[];
  const activeBuildings = allBuildings.filter((b) => !hiddenBuildings.includes(b.id));
  const allQuests = db.select().from(quests).all();
  const allLivingCitizens = db
    .select()
    .from(citizens)
    .where(ne(citizens.status, "dead"))
    .all()
    .filter((c) => c.draft !== 1);

  const livingNotables = allLivingCitizens.filter((c) => c.role === "notable");
  const notablesByBuilding = new Map<string, { id: number; name: string; npcRole: string | null; description: string | null; portrait: string | null; concealed: number }[]>();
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

  const buildingsWithNpcs = allBuildings.map((b) => ({
    ...b,
    notables: notablesByBuilding.get(b.id) ?? [],
    upgradeQuest: b.upgradeQuestId
      ? (allQuests.find((q) => q.id === b.upgradeQuestId) ?? null)
      : null,
  }));

  let healthy: number, injured: number, totalPop: number, notableCount: number;
  if (allLivingCitizens.length > 0) {
    healthy = allLivingCitizens.filter((c) => c.status === "healthy").length;
    injured = allLivingCitizens.filter((c) => c.status === "injured").length;
    totalPop = allLivingCitizens.length;
    notableCount = allLivingCitizens.filter((c) => c.role === "notable" && c.status === "healthy").length;
  } else {
    const pop = db.select().from(population).where(eq(population.id, 1)).get();
    healthy = pop?.healthy ?? 0;
    injured = pop?.injured ?? 0;
    totalPop = healthy + injured;
    notableCount = livingNotables.length;
  }

  const workable = allLivingCitizens.filter((c) => canWork(c)).length;
  const assignedWorkers = allLivingCitizens.filter((c) => c.buildingId !== null && canWork(c)).length;

  const housingCapacity = activeBuildings.reduce((sum, b) => {
    const bp = BUILDING_BLUEPRINTS[b.id];
    return sum + (bp ? (bp[b.level as Level]?.housingCapacity ?? 0) : 0);
  }, 0);
  const graveCapacity = activeBuildings.reduce((sum, b) => {
    const bp = BUILDING_BLUEPRINTS[b.id];
    return sum + (bp ? (bp[b.level as Level]?.graveCapacity ?? 0) : 0);
  }, 0);
  const deadCount = db.select({ n: sql<number>`count(*)` }).from(citizens).where(eq(citizens.status, "dead")).get()?.n ?? 0;
  const graveyardFull = graveCapacity > 0 && deadCount >= graveCapacity;
  const awayCount = allLivingCitizens.filter((c) => c.away === 1).length;
  const settlers = Math.max(0, (totalPop - awayCount) - housingCapacity);
  const stormActive = cityRow.stormActive === 1;
  const effectiveMorale = computeEffectiveMorale(cityRow.morale, graveyardFull, settlers > 0, {
    buildings: activeBuildings,
    injuredCount: injured,
    gold: cityRow.gold,
    food: cityRow.food,
    stormActive,
  });

  const initial: CitySnapshot = {
    city: { ...cityRow, population: totalPop },
    buildings: buildingsWithNpcs,
    population: { healthy, injured },
    dailyRates: (() => {
      const base = calculateDailyRates(activeBuildings, totalPop, notableCount, injured, effectiveMorale);
      return { ...base, working: assignedWorkers, freePopulation: Math.max(0, workable - assignedWorkers) };
    })(),
    housing: { capacity: housingCapacity, settlers, graveCapacity, graveyardFull },
    mapSettings: {
      hiddenBuildings,
      concealedBuildings: JSON.parse(cityRow.concealedBuildings ?? "[]") as string[],
      stormActive,
      stormMessage: cityRow.stormMessage ?? "",
      nightMode: cityRow.nightMode === 1,
    },
  };

  return <CityView initial={initial} />;
}
