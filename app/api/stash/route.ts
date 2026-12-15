import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { city, townRecords } from "@/lib/schema";
import { emitCityUpdate } from "@/lib/sse";
import { isDmAuthenticated } from "@/lib/auth";
import { isCityLocked, CITY_LOCKED_MESSAGE } from "@/lib/lock";

export async function POST(req: NextRequest) {
  if (isCityLocked() && !(await isDmAuthenticated())) {
    return NextResponse.json({ error: CITY_LOCKED_MESSAGE }, { status: 423 });
  }

  const { amount, from, note } = (await req.json()) as {
    amount: number;
    from?: string;
    note?: string;
  };

  if (!amount || amount <= 0) {
    return NextResponse.json({ error: "Amount must be a positive number." }, { status: 400 });
  }

  const cityRow = db.select().from(city).where(eq(city.id, 1)).get()!;

  db.update(city)
    .set({ gold: cityRow.gold + amount, debtDays: cityRow.gold + amount < 0 ? cityRow.debtDays : 0 })
    .where(eq(city.id, 1))
    .run();

  const donor = from?.trim() || "Anonymous";
  const description = `Stash deposit: +${amount} gold from ${donor}${note?.trim() ? ` — "${note.trim()}"` : ""}.`;

  db.insert(townRecords)
    .values({
      gameDate: cityRow.currentDate,
      realTs: new Date().toISOString(),
      type: "stash",
      description,
    })
    .run();

  emitCityUpdate();
  return NextResponse.json({ ok: true, newGold: cityRow.gold + amount });
}
