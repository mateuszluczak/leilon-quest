import { readdirSync } from "node:fs";
import { join } from "node:path";
import { workplaces } from "@/lib/gates";
import { roster } from "@/lib/roster";
import { foodBudget } from "@/lib/traits";
import { withWorkforce } from "@/lib/trades";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { isDmAuthenticated } from "@/lib/auth";
import { db } from "@/lib/db";
import { buildings, city, population, quests } from "@/lib/schema";
import type { CitySnapshot } from "@/lib/types";
import { calculateDailyRates, cityConditions } from "@/lib/resources";
import { canWork, hasWorkingHealth } from "@/lib/names";
import AdminView from "@/components/admin/AdminView";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const authed = await isDmAuthenticated();
  if (!authed) redirect("/admin/login");

  const cityRow = db.select().from(city).where(eq(city.id, 1)).get();
  if (!cityRow) redirect("/admin/login");

  const residents = roster();
  const allBuildings = withWorkforce(workplaces(db.select().from(buildings).all(), cityRow.palisadeLevel, cityRow.plotState), residents, cityRow.professionsEnabled === 1, cityRow.currentDate);
  const hiddenBuildings = JSON.parse(cityRow.hiddenBuildings ?? "[]") as string[];
  const activeBuildings = allBuildings.filter((b) => !hiddenBuildings.includes(b.id));
  const allQuests = db.select().from(quests).all();
  const allLivingCitizens = residents.filter(c => !c.draft && c.status !== "dead");

  const livingNotables = allLivingCitizens.filter((c) => c.role === "notable");
  const notablesByBuilding = new Map<string, { id: number; name: string; npcRole: string | null; description: string | null; descriptionPl?: string | null; gender?: string; portrait: string | null; concealed: number }[]>();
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
    notableCount = allLivingCitizens.filter((c) => c.role === "notable" && hasWorkingHealth(c.status)).length;
  } else {
    const pop = db.select().from(population).where(eq(population.id, 1)).get();
    healthy = pop?.healthy ?? 0;
    injured = pop?.injured ?? 0;
    totalPop = healthy + injured;
    notableCount = livingNotables.length;
  }

  const workable = allLivingCitizens.filter((c) => canWork(c)).length;
  const assignedWorkers = allLivingCitizens.filter((c) => c.buildingId !== null && canWork(c)).length;

  const deadCount = residents.filter(c => !c.draft && c.status === "dead").length;
  const awayCount = allLivingCitizens.filter((c) => c.away === 1).length;
  const stormActive = cityRow.stormActive === 1;
  const { housing, moraleModifier, effectiveMorale } = cityConditions(
    cityRow, activeBuildings, totalPop - awayCount, deadCount, injured,
  );

  const initial: CitySnapshot = {
    city: { ...cityRow, population: totalPop },
    buildings: buildingsWithNpcs.filter(b => b.id !== "palisade" && !b.id.startsWith("farm-")),
    farms: buildingsWithNpcs.filter(b=>b.id.startsWith("farm-")),
    gates: buildingsWithNpcs.find(b => b.id === "palisade"),
    population: { healthy, injured, exhausted: allLivingCitizens.filter(c => c.status === "exhausted").length },
    dailyRates: (() => {
      const base = calculateDailyRates(activeBuildings, totalPop, notableCount, injured, effectiveMorale, 100, residents.length ? foodBudget(residents, activeBuildings).total : undefined, cityRow.materials,cityRow.plotState);
      return { ...base, working: assignedWorkers, freePopulation: Math.max(0, workable - assignedWorkers) };
    })(),
    housing, moraleModifier,
    mapSettings: {
      hiddenBuildings,
      concealedBuildings: JSON.parse(cityRow.concealedBuildings ?? "[]") as string[],
      stormActive,
      stormMessage: cityRow.stormMessage ?? "",
      nightMode: cityRow.nightMode === 1,
    },
  };

  const sprites = readdirSync(join(process.cwd(), "public/sprites/buildings"))
    .map(file => `/sprites/buildings/${file}`);
  return <AdminView initial={initial} sprites={sprites} />;
}
