import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNotNull, lte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { buildings, citizens, city, population, townRecords } from "@/lib/schema";
import { calculateAccrual, computeEffectiveMorale } from "@/lib/resources";
import { BUILDING_BLUEPRINTS, LEVEL_LABEL, NEXT_LEVEL, type Level } from "@/lib/game-data";
import { formatHarptosDate } from "@/lib/harptos";
import { emitCityUpdate } from "@/lib/sse";

export async function POST(req: NextRequest) {
  const { newDate, force } = (await req.json()) as { newDate: string; force?: boolean };

  if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate)) {
    return NextResponse.json(
      { error: "Invalid date format. Use YYYY-MM-DD." },
      { status: 400 }
    );
  }

  const cityRow = db.select().from(city).where(eq(city.id, 1)).get()!;

  if (!force && newDate <= cityRow.currentDate) {
    return NextResponse.json(
      { error: "New date must be after the current in-game date." },
      { status: 400 }
    );
  }

  const allBuildings = db.select().from(buildings).all();
  const hiddenBuildings = JSON.parse(cityRow.hiddenBuildings ?? "[]") as string[];
  const activeBuildings = allBuildings.filter((b) => !hiddenBuildings.includes(b.id));
  const pop = db.select().from(population).where(eq(population.id, 1)).get();
  const totalPop = (pop?.healthy ?? 0) + (pop?.injured ?? 0);

  const graveCapacity = activeBuildings.reduce((sum, b) => {
    const bp = BUILDING_BLUEPRINTS[b.id];
    return sum + (bp ? (bp[b.level as Level]?.graveCapacity ?? 0) : 0);
  }, 0);
  const housingCapacity = activeBuildings.reduce((sum, b) => {
    const bp = BUILDING_BLUEPRINTS[b.id];
    return sum + (bp ? (bp[b.level as Level]?.housingCapacity ?? 0) : 0);
  }, 0);
  const deadCount = db.select({ n: sql<number>`count(*)` }).from(citizens).where(eq(citizens.status, "dead")).get()?.n ?? 0;
  const graveyardFull = graveCapacity > 0 && deadCount >= graveCapacity;
  const settlers = Math.max(0, totalPop - housingCapacity);
  const effectiveMorale = computeEffectiveMorale(cityRow.morale, graveyardFull, settlers > 0, {
    buildings: activeBuildings,
    injuredCount: pop?.injured ?? 0,
    gold: cityRow.gold,
    food: cityRow.food,
    stormActive: cityRow.stormActive === 1,
  });

  const { gold, materials, food, days } = calculateAccrual(
    cityRow.currentDate,
    newDate,
    activeBuildings,
    totalPop,
    effectiveMorale,
  );

  const newGold = cityRow.gold + gold;
  const newMaterials = Math.max(0, cityRow.materials + materials);
  const newFood = Math.max(0, cityRow.food + food);

  db.update(city)
    .set({
      currentDate: newDate,
      gold: newGold,
      materials: newMaterials,
      food: newFood,
    })
    .where(eq(city.id, 1))
    .run();

  const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
  db.insert(townRecords)
    .values({
      gameDate: newDate,
      realTs: new Date().toISOString(),
      type: "time_advance",
      description: `Time advanced ${days} day${days !== 1 ? "s" : ""} to ${formatHarptosDate(newDate)}. Net: ${fmt(gold)} gold, ${fmt(materials)} materials, ${fmt(food)} food.`,
    })
    .run();

  // Complete any constructions whose end date has arrived
  const completed = db
    .select()
    .from(buildings)
    .where(and(isNotNull(buildings.upgradeEndDate), lte(buildings.upgradeEndDate, newDate)))
    .all();

  for (const b of completed) {
    const currentLevel = b.level as Level;
    const nextLevel = NEXT_LEVEL[currentLevel];
    const newStats = nextLevel ? BUILDING_BLUEPRINTS[b.id]?.[nextLevel] : null;

    db.update(buildings)
      .set({
        // Apply the level bump now — benefits unlock only at completion.
        ...(nextLevel ? { level: nextLevel } : {}),
        ...(newStats ? {
          goldPerDay: newStats.goldPerDay,
          matsPerDay: newStats.matsPerDay,
          foodPerDay: newStats.foodPerDay,
        } : {}),
        upgradeEndDate: null,
        upgradePrevLevel: null,
        upgradeBuildersCount: null,
      })
      .where(eq(buildings.id, b.id))
      .run();
    db.insert(townRecords)
      .values({
        gameDate: newDate,
        realTs: new Date().toISOString(),
        type: "upgrade",
        description: nextLevel
          ? `${b.name} construction complete — now ${LEVEL_LABEL[nextLevel]}.`
          : `${b.name} construction complete.`,
      })
      .run();
  }

  emitCityUpdate();
  return NextResponse.json({ ok: true, days, gold, materials, food });
}
