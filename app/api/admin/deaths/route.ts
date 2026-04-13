import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { city, population, townRecords } from "@/lib/schema";
import { emitCityUpdate } from "@/lib/sse";

export async function POST(req: NextRequest) {
  const { count } = (await req.json()) as { count: number };

  if (!count || count < 1) {
    return NextResponse.json({ error: "count must be at least 1" }, { status: 400 });
  }

  const cityRow = db.select().from(city).where(eq(city.id, 1)).get()!;
  const pop = db.select().from(population).where(eq(population.id, 1)).get() ?? { healthy: 0, injured: 0 };

  // Deduct from healthy first, then injured
  let remaining = count;
  const deductedHealthy = Math.min(remaining, pop.healthy);
  remaining -= deductedHealthy;
  const deductedInjured = Math.min(remaining, pop.injured);
  const totalDeducted = deductedHealthy + deductedInjured;

  const newHealthy = pop.healthy - deductedHealthy;
  const newInjured = pop.injured - deductedInjured;
  const newTotal = newHealthy + newInjured;

  db.insert(population)
    .values({ id: 1, healthy: newHealthy, injured: newInjured })
    .onConflictDoUpdate({ target: population.id, set: { healthy: newHealthy, injured: newInjured } })
    .run();

  db.update(city)
    .set({
      population: newTotal,
      totalDeceased: cityRow.totalDeceased + totalDeducted,
    })
    .where(eq(city.id, 1))
    .run();

  db.insert(townRecords)
    .values({
      gameDate: cityRow.currentDate,
      realTs: new Date().toISOString(),
      type: "population",
      description: `${totalDeducted} citizen${totalDeducted !== 1 ? "s" : ""} died. Total deceased since founding: ${cityRow.totalDeceased + totalDeducted}.`,
    })
    .run();

  emitCityUpdate();
  return NextResponse.json({ ok: true, totalDeducted, totalDeceased: cityRow.totalDeceased + totalDeducted });
}
