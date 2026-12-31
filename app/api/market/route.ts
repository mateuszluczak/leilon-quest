import { storageLimit } from "@/lib/storage";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { buildings, city, townRecords } from "@/lib/schema";
import { MARKET_RATES, type Level } from "@/lib/game-data";
import { emitCityUpdate } from "@/lib/sse";
import { isDmAuthenticated } from "@/lib/auth";
import { isCityLocked, CITY_LOCKED_MESSAGE } from "@/lib/lock";

export async function POST(req: NextRequest) {
  if (isCityLocked() && !(await isDmAuthenticated())) {
    return NextResponse.json({ error: CITY_LOCKED_MESSAGE }, { status: 423 });
  }

  const body = (await req.json()) as {
    action: "buy" | "sell";
    resource: "materials" | "food";
    amount: number;
  };

  const { action, resource, amount } = body;

  if (action !== "buy" && action !== "sell") {
    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  }
  if (resource !== "materials" && resource !== "food") {
    return NextResponse.json({ error: "Invalid resource." }, { status: 400 });
  }
  if (!Number.isInteger(amount) || amount <= 0 || amount > 10_000) {
    return NextResponse.json({ error: "Amount must be a positive integer." }, { status: 400 });
  }

  const market = db.select().from(buildings).where(eq(buildings.id, "market")).get();
  if (!market || market.level === "ruined") {
    return NextResponse.json({ error: "The market is in ruins — no trading is possible." }, { status: 400 });
  }

  const rate = MARKET_RATES[market.level as Level];
  if (!rate) {
    return NextResponse.json({ error: "The market is not operational." }, { status: 400 });
  }

  const cityRow = db.select().from(city).where(eq(city.id, 1)).get()!;

  if (action === "buy") {
    const limit = storageLimit(db.select().from(buildings).where(eq(buildings.id,"warehouse")).all());
    if (cityRow[resource]+amount>limit) return NextResponse.json({error:"Not enough warehouse space."},{status:409});
    const goldCost = Math.ceil(amount * rate);
    if (cityRow.gold < goldCost) {
      return NextResponse.json(
        { error: `Not enough gold. Need ${goldCost}g, have ${cityRow.gold}g.` },
        { status: 400 }
      );
    }
    db.update(city)
      .set({
        gold: cityRow.gold - goldCost,
        ...(resource === "materials"
          ? { materials: cityRow.materials + amount }
          : { food: cityRow.food + amount }),
      })
      .where(eq(city.id, 1))
      .run();
    db.insert(townRecords).values({
      gameDate: cityRow.currentDate,
      realTs: new Date().toISOString(),
      type: "resource",
      description: `Market: Bought ${amount} ${resource} for ${goldCost} gold.`,
    }).run();
    emitCityUpdate();
    return NextResponse.json({ ok: true, goldSpent: goldCost, received: amount });
  }

  // sell
  const goldYield = Math.floor(amount / rate);
  const have = resource === "materials" ? cityRow.materials : cityRow.food;
  if (have < amount) {
    return NextResponse.json(
      { error: `Not enough ${resource}. Need ${amount}, have ${have}.` },
      { status: 400 }
    );
  }
  if (goldYield <= 0) {
    return NextResponse.json(
      { error: `Amount too small to yield any gold at this market level.` },
      { status: 400 }
    );
  }
  db.update(city)
    .set({
      gold: cityRow.gold + goldYield, debtDays: cityRow.gold + goldYield < 0 ? cityRow.debtDays : 0,
      ...(resource === "materials"
        ? { materials: cityRow.materials - amount }
        : { food: cityRow.food - amount }),
    })
    .where(eq(city.id, 1))
    .run();
  db.insert(townRecords).values({
    gameDate: cityRow.currentDate,
    realTs: new Date().toISOString(),
    type: "resource",
    description: `Market: Sold ${amount} ${resource} for ${goldYield} gold.`,
  }).run();
  emitCityUpdate();
  return NextResponse.json({ ok: true, goldYield, sold: amount });
}
