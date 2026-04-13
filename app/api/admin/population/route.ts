import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { city, population, townRecords } from "@/lib/schema";
import { emitCityUpdate } from "@/lib/sse";

export async function PATCH(req: NextRequest) {
  const { healthy, injured } = (await req.json()) as {
    healthy: number;
    injured: number;
  };

  if (healthy < 0 || injured < 0) {
    return NextResponse.json(
      { error: "Values cannot be negative" },
      { status: 400 }
    );
  }

  const cityRow = db.select().from(city).where(eq(city.id, 1)).get()!;
  const total = healthy + injured;

  db.insert(population)
    .values({ id: 1, healthy, injured })
    .onConflictDoUpdate({ target: population.id, set: { healthy, injured } })
    .run();

  db.update(city).set({ population: total }).where(eq(city.id, 1)).run();

  db.insert(townRecords)
    .values({
      gameDate: cityRow.currentDate,
      realTs: new Date().toISOString(),
      type: "population",
      description: `Population updated: ${healthy} healthy, ${injured} injured (total: ${total}).`,
    })
    .run();

  emitCityUpdate();
  return NextResponse.json({ ok: true });
}
