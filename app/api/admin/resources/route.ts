import { storageLimit } from "@/lib/storage";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { buildings, city, townRecords } from "@/lib/schema";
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
  const appliedGold = Math.max(gold, -Math.max(0, cityRow.gold));
  const newGold = cityRow.gold + appliedGold;
  const limit = storageLimit(db.select().from(buildings).where(eq(buildings.id,"warehouse")).all());
  if ((materials>0 && cityRow.materials+materials>limit) || (food>0 && cityRow.food+food>limit)) {
    return NextResponse.json({error:"Not enough warehouse space."},{status:409});
  }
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
  const changes = {
    gold: appliedGold,
    materials: Math.max(materials, -cityRow.materials),
    food: Math.max(food, -cityRow.food),
  };
  const parts = Object.entries(changes)
    .filter(([, amount]) => amount !== 0)
    .map(([name, amount]) => `${amount > 0 ? "+" : ""}${amount} ${name}`);
  if (parts.length) {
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
