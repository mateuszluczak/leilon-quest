import { PALISADE_PROJECT } from "@/lib/gates";
import { syncPopulation } from "@/lib/create-citizen";
import { roster } from "@/lib/roster";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { buildings, citizens, city, population, townRecords } from "@/lib/schema";
import { formatHarptosDate } from "@/lib/harptos";
import { emitCityUpdate } from "@/lib/sse";
import { simulateTime } from "@/lib/simulateTime";
import { trainingStateOf, TRADES, tradeLevel, withWorkforce } from "@/lib/trades";
import { isDmAuthenticated } from "@/lib/auth";

function validDate(date: unknown): date is string {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

function validProduction(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 100;
}

const invalidProduction = () => NextResponse.json({ error: "Production must be a whole percentage from 0 to 100." }, { status: 400 });

export async function GET(req: NextRequest) {
  if (!await isDmAuthenticated()) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const raw = req.nextUrl.searchParams.get("firstDayProduction") ?? "100";
  const firstDayProduction = Number(raw);
  if (!/^\d+$/.test(raw) || !validProduction(firstDayProduction)) return invalidProduction();
  const newDate = req.nextUrl.searchParams.get("newDate");
  if (!validDate(newDate)) return NextResponse.json({ error: "Invalid date." }, { status: 400 });
  const cityRow = db.select().from(city).where(eq(city.id, 1)).get();
  if (!cityRow) return NextResponse.json({ error: "City not initialised" }, { status: 409 });
  const preview = simulateTime({
    city: cityRow, buildings: db.select().from(buildings).all(), citizens: roster(),
    fallbackPopulation: db.select().from(population).where(eq(population.id, 1)).get(),
  }, newDate, firstDayProduction);
  return NextResponse.json({ newDate, firstDayProduction, days: preview.days, gold: preview.gold, materials: preview.materials, food: preview.food, rates: preview.rates, foodShortage: preview.city.foodShortage, debtDays: preview.city.debtDays, completed: preview.completed, rested: preview.rested, accidents: preview.accidents });
}

export async function POST(req: NextRequest) {
  if (!await isDmAuthenticated()) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const { newDate, force, firstDayProduction = 100 } = await req.json() as { newDate: unknown; force?: boolean; firstDayProduction?: unknown };
  if (!validProduction(firstDayProduction)) return invalidProduction();
  if (!validDate(newDate)) return NextResponse.json({ error: "Invalid date. Use YYYY-MM-DD." }, { status: 400 });
  const result = db.transaction((tx) => {
    const cityRow = tx.select().from(city).where(eq(city.id, 1)).get();
    if (!cityRow || (!force && newDate <= cityRow.currentDate)) return null;
    const originalCitizens = roster(tx);
    const simulated = simulateTime({
      city: cityRow, buildings: tx.select().from(buildings).all(), citizens: originalCitizens,
      fallbackPopulation: tx.select().from(population).where(eq(population.id, 1)).get(),
    }, newDate, firstDayProduction);
    tx.update(city).set({
      palisadeLevel: simulated.city.palisadeLevel, currentDate: newDate, gold: simulated.city.gold, materials: simulated.city.materials,
      foodShortage: simulated.city.foodShortage, debtDays: simulated.city.debtDays, lastPatrol: simulated.city.lastPatrol,
      food: simulated.city.food, experienceThroughDate: simulated.city.experienceThroughDate,
    }).where(eq(city.id, 1)).run();
    const fmt = (n: number) => `${n >= 0 ? "+" : ""}${n}`;
    const record = (date: string, type: string, description: string) => tx.insert(townRecords).values({ gameDate: date, realTs: new Date().toISOString(), type, description }).run();
    const productionNote = simulated.days && firstDayProduction < 100
      ? ` (production on ${formatHarptosDate(cityRow.currentDate)}: ${firstDayProduction}%)` : "";
    record(newDate, "time_advance", `Time advanced ${simulated.days} days to ${formatHarptosDate(newDate)}${productionNote}. Net: ${fmt(simulated.gold)} gold, ${fmt(simulated.materials)} materials, ${fmt(simulated.food)} food.`);
    for (const discovery of simulated.discoveries) record(discovery.date, "trait", discovery.description);
    for (const completion of simulated.completed) {
      if (completion.id === PALISADE_PROJECT) {
        tx.delete(buildings).where(eq(buildings.id, PALISADE_PROJECT)).run();
      } else {
        const building = simulated.buildings.find((b) => b.id === completion.id)!;
        tx.update(buildings).set(building).where(eq(buildings.id, building.id)).run();
      }
      record(completion.date, "upgrade", `${completion.name} construction complete — now ${completion.level}.`);
    }
    for (const citizen of simulated.citizens) {
      const before = originalCitizens.find((c) => c.id === citizen.id)!;
      if (citizen.status === before.status && citizen.traits === before.traits && citizen.practiceCredits === before.practiceCredits && !TRADES.some((trade) => citizen[trade.field] !== before[trade.field] || citizen[trade.idleField] !== before[trade.idleField])) continue;
      tx.update(citizens).set({ ...trainingStateOf(citizen), status: citizen.status, buildingId: citizen.buildingId, traits: citizen.traits, practiceCredits: citizen.practiceCredits }).where(eq(citizens.id, citizen.id)).run();
      for (const trade of TRADES) {
        const level = tradeLevel(citizen[trade.field]);
        if (level.name !== tradeLevel(before[trade.field]).name) record(newDate, "experience", `${citizen.firstName} ${citizen.lastName} is now ${level.name} in ${trade.name} (${citizen[trade.field]} days).`);
      }
    }
    if (simulated.accidents.length) {
      syncPopulation(tx);
      const affected = new Set(simulated.accidents.map(a => a.buildingId));
      const sites = simulated.buildings.filter(b => affected.has(b.id));
      for (const { id, workers, notableWorkers } of withWorkforce(sites, simulated.citizens, cityRow.professionsEnabled === 1)) {
        tx.update(buildings).set({ workers, notableWorkers }).where(eq(buildings.id, id)).run();
      }
      for (const accident of simulated.accidents) {
        if (!accident.concealed) record(accident.date, "population", `${accident.name} was injured in a workplace accident.`);
      }
    }
    return { ok: true, days: simulated.days, gold: simulated.gold, materials: simulated.materials, food: simulated.food };
  });
  if (!result) return NextResponse.json({ error: "New date must be after the current in-game date." }, { status: 400 });
  emitCityUpdate();
  return NextResponse.json(result);
}
