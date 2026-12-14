import { linkQuests } from "@/lib/quest-mentions";
import { roster } from "@/lib/roster";
import { foodBudget } from "@/lib/traits";
import { withWorkforce } from "@/lib/trades";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { buildings, city, population, quests } from "@/lib/schema";
import type { CitySnapshot } from "@/lib/types";
import { calculateDailyRates, computeEffectiveMorale } from "@/lib/resources";
import { BUILDING_BLUEPRINTS, type Level } from "@/lib/game-data";
import { canWork } from "@/lib/names";
import { isDmAuthenticated, isPlayerAuthenticated } from "@/lib/auth";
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

  const residents = roster();
  const allBuildings = withWorkforce(db.select().from(buildings).all(), residents, cityRow.professionsEnabled === 1, cityRow.currentDate);
  const hiddenBuildings = JSON.parse(cityRow.hiddenBuildings ?? "[]") as string[];
  const activeBuildings = allBuildings.filter((b) => !hiddenBuildings.includes(b.id));
  const allQuests = linkQuests(db.select().from(quests).all(), residents, await isDmAuthenticated());
  const allLivingCitizens = residents.filter(c => !c.draft && c.status !== "dead");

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
  const deadCount = residents.filter(c => !c.draft && c.status === "dead").length;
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
      const base = calculateDailyRates(activeBuildings, totalPop, notableCount, injured, effectiveMorale, 100, residents.length ? foodBudget(residents, activeBuildings).total : undefined);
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
