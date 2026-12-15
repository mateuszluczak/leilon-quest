import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { city, townRecords } from "@/lib/schema";
import { emitCityUpdate } from "@/lib/sse";

export async function POST(req: NextRequest) {
  const {
    gold = 0,
    materials = 0,
    food = 0,
    moraleTo,
    reason,
  } = (await req.json()) as {
    gold?: number;
    materials?: number;
    food?: number;
    moraleTo?: number;
    reason: string;
  };

  if (!reason?.trim()) {
    return NextResponse.json({ error: "Reason is required" }, { status: 400 });
  }

  const isMoraleChange = moraleTo !== undefined;
  const isResourceChange = gold !== 0 || materials !== 0 || food !== 0;

  if (!isMoraleChange && !isResourceChange) {
    return NextResponse.json(
      { error: "At least one resource must be non-zero" },
      { status: 400 }
    );
  }

  const cityRow = db.select().from(city).where(eq(city.id, 1)).get()!;

  // An adjustment cannot create more debt or forgive an existing deficit.
  const newGold = cityRow.gold + Math.max(gold, -Math.max(0, cityRow.gold));
  const newMaterials = Math.max(0, cityRow.materials + materials);
  const newFood = Math.max(0, cityRow.food + food);
  const newMorale = isMoraleChange
    ? Math.max(-100, Math.min(100, moraleTo!))
    : cityRow.morale;

  db.update(city)
    .set({ gold: newGold, debtDays: newGold < 0 ? cityRow.debtDays : 0, materials: newMaterials, food: newFood, morale: newMorale })
    .where(eq(city.id, 1))
    .run();

  // Audit resource changes
  if (isResourceChange) {
    const parts: string[] = [];
    if (gold !== 0) parts.push(`${gold > 0 ? "+" : ""}${gold} gold`);
    if (materials !== 0) parts.push(`${materials > 0 ? "+" : ""}${materials} materials`);
    if (food !== 0) parts.push(`${food > 0 ? "+" : ""}${food} food`);

    db.insert(townRecords)
      .values({
        gameDate: cityRow.currentDate,
        realTs: new Date().toISOString(),
        type: "resource",
        description: `Resources adjusted: ${parts.join(", ")}. Reason: ${reason.trim()}`,
      })
      .run();
  }

  // Audit morale changes
  if (isMoraleChange && newMorale !== cityRow.morale) {
    const sign = newMorale > cityRow.morale ? "+" : "";
    db.insert(townRecords)
      .values({
        gameDate: cityRow.currentDate,
        realTs: new Date().toISOString(),
        type: "morale",
        description: `Morale changed from ${cityRow.morale} to ${newMorale} (${sign}${newMorale - cityRow.morale}). Reason: ${reason.trim()}`,
      })
      .run();
  }

  emitCityUpdate();
  return NextResponse.json({ ok: true, gold: newGold, materials: newMaterials, food: newFood, morale: newMorale });
}
