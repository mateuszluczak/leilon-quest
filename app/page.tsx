import { headers } from "next/headers";
import { mapAssets } from "@/lib/map-assets";
import { randomInt } from "node:crypto";
import { formatHarptosDate } from "@/lib/harptos";
import { daytimeWalkers, residentialPool, walkerCandidates } from "@/lib/walkers";
import { workplaces } from "@/lib/gates";
import { linkQuests } from "@/lib/quest-mentions";
import { roster } from "@/lib/roster";
import { foodBudget } from "@/lib/traits";
import { withWorkforce } from "@/lib/trades";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { buildings, city, population, quests } from "@/lib/schema";
import type { CitySnapshot } from "@/lib/types";
import { calculateDailyRates, cityConditions } from "@/lib/resources";
import { canWork, hasWorkingHealth } from "@/lib/names";
import { isDmAuthenticated, isPlayerAuthenticated } from "@/lib/auth";
import CityView from "@/components/map/CityView";

const loadingLines = [
  "Waking up Hazz Yorrum…",
  "Waking up Hazz Yorrum again…",
  "Counting Pinchwit’s goats…",
  "Looking for Pinchwit’s last goat…",
  "Checking if Ailon has any beer left…",
  "Convincing Grizzelda the budget adds up…",
  "Figuring out where the patrol went this time…",
  "Trying to decipher Talivar’s notes…",
  "Clearing the slops from the tavern steps…",
  "Checking if everyone has a place to sleep…",
  "Estimating palisade repair costs. Again…",
  "Pretending everything is under control…",
  "Consulting the Dungeon Master…",
  "Preparing the next crisis…"
];

export const dynamic = "force-dynamic";

export function generateMetadata() {
  const row = db.select({ date: city.currentDate }).from(city).where(eq(city.id, 1)).get();
  return { title: row ? `Leilon - ${formatHarptosDate(row.date)}` : "Leilon" };
}

export default async function PlayerPage({searchParams}:{searchParams:Promise<{sandbox?:string}>}) {
  const dm=await isDmAuthenticated();
  const sandbox=process.env.NODE_ENV==="development" && dm && (await searchParams).sandbox==="1" &&
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test((await headers()).get("host")??"");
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
  const allBuildings = withWorkforce(workplaces(db.select().from(buildings).all(), cityRow.palisadeLevel, cityRow.plotState), residents, cityRow.professionsEnabled === 1, cityRow.currentDate);
  const hiddenBuildings = JSON.parse(cityRow.hiddenBuildings ?? "[]") as string[];
  const concealedBuildings = JSON.parse(cityRow.concealedBuildings ?? "[]") as string[];
  const activeBuildings = allBuildings.filter((b) => !hiddenBuildings.includes(b.id));
  const allQuests = linkQuests(db.select().from(quests).all(), residents, dm);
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
      concealedBuildings,
      walkerCandidates: walkerCandidates(residents, hiddenBuildings, concealedBuildings),
      residential: cityRow.showWalkers ? residentialPool(residents) : undefined,
      ...(cityRow.showWalkers ? daytimeWalkers(residents, hiddenBuildings, concealedBuildings) : { walkers: [] }),
      stormActive,
      stormMessage: cityRow.stormMessage ?? "",
      nightMode: cityRow.nightMode === 1,
    },
  };

  return <CityView key={String(sandbox)} preview={sandbox} assets={mapAssets} initial={initial} loadingLine={loadingLines[randomInt(loadingLines.length)]} />;
}
