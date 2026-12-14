import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { citizens, city, townRecords } from "@/lib/schema";
import { isDmAuthenticated } from "@/lib/auth";
import { emitCityUpdate } from "@/lib/sse";
import { TRADES, type Experience } from "@/lib/trades";

function validExperience(value: unknown): value is Experience {
  if (!value || typeof value !== "object") return false;
  return TRADES.every(({ field }) => {
    const days = (value as Record<string, unknown>)[field];
    return typeof days === "number" && Number.isSafeInteger(days) && days >= 0 && days <= 1000000;
  });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await isDmAuthenticated()) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: "Invalid citizen id" }, { status: 400 });
  let body: { experience?: unknown; expectedExperience?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  if (!body || !validExperience(body.experience) || !validExperience(body.expectedExperience)) {
    return NextResponse.json({ error: "Experience must contain whole days from 0 to 1,000,000 for each trade." }, { status: 400 });
  }
  const experience = body.experience;
  const expected = body.expectedExperience;
  const error = db.transaction((tx) => {
    const citizen = tx.select().from(citizens).where(eq(citizens.id, id)).get();
    if (!citizen) return { error: "Citizen not found", status: 404 };
    if (citizen.role === "notable") return { error: "Notable citizens do not use trades or experience.", status: 400 };
    if (TRADES.some(({ field }) => citizen[field] !== expected[field])) return { error: "Experience changed while editing. Reload the citizen and try again.", status: 409 };
    const changes = TRADES.filter(({ field }) => citizen[field] !== experience[field]);
    if (!changes.length) return null;
    const updates = Object.fromEntries(TRADES.map(({ field }) => [field, experience[field]]));
    const practiceCredits = { ...citizen.practiceCredits };
    for (const trade of changes) {
      updates[trade.idleField] = 0;
      delete practiceCredits[trade.id];
    }
    tx.update(citizens).set({ ...updates, practiceCredits }).where(eq(citizens.id, id)).run();
    const date = tx.select().from(city).where(eq(city.id, 1)).get()!.currentDate;
    tx.insert(townRecords).values({
      gameDate: date, realTs: new Date().toISOString(), type: "experience",
      description: `DM adjusted experience for ${citizen.firstName} ${citizen.lastName}: ${changes.map((t) => `${t.name} ${citizen[t.field]} → ${experience[t.field]} days`).join(", ")}.`,
    }).run();
    return null;
  });
  if (error) return NextResponse.json({ error: error.error }, { status: error.status });
  emitCityUpdate();
  return NextResponse.json({ ok: true });
}
