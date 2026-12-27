import { roster } from "@/lib/roster";
import { NextResponse } from "next/server";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { buildings, city, population, townRecords } from "@/lib/schema";
import { isDmAuthenticated } from "@/lib/auth";
import { buildResourceHistory } from "@/lib/resource-history";
import { buildEconomySnapshot } from "@/lib/economy";

export async function GET() {
  const isDm = await isDmAuthenticated();
  const cityRow = db.select().from(city).where(eq(city.id, 1)).get();
  if (!cityRow) return NextResponse.json({ error: "City not initialised" }, { status: 409 });
  const snapshot = buildEconomySnapshot({
    city: cityRow, buildings: db.select().from(buildings).all(), citizens: roster(),
    fallbackPopulation: db.select().from(population).where(eq(population.id, 1)).get(), isDm,
  });
  const records = db.select().from(townRecords).where(inArray(townRecords.type, ["resource", "time_advance", "upgrade", "stash", "event"])).orderBy(desc(townRecords.id)).limit(5000).all();
  return NextResponse.json({ ...snapshot, history: buildResourceHistory(snapshot.date, snapshot.stock, records) });
}
