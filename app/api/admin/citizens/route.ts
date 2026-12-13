import { NextRequest, NextResponse } from "next/server";
import { eq, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { citizens, city, population, townRecords } from "@/lib/schema";
import {
  rollRace, rollGender, rollAge, rollRole,
  pickFirstName, pickLastName,
} from "@/lib/names";
import { emitCityUpdate } from "@/lib/sse";

function syncPopulation() {
  const alive = db.select().from(citizens).where(ne(citizens.status, "dead")).all();
  const healthy = alive.filter((c) => c.status === "healthy").length;
  const injured = alive.filter((c) => c.status === "injured").length;
  db.insert(population)
    .values({ id: 1, healthy, injured })
    .onConflictDoUpdate({ target: population.id, set: { healthy, injured } })
    .run();
  db.update(city).set({ population: alive.length }).where(eq(city.id, 1)).run();
}

export async function POST(req: NextRequest) {
  const body = await req.json() as {
    random?: boolean;
    firstName?: string;
    lastName?: string;
    race?: string;
    gender?: string;
    age?: number;
    role?: string;
    draft?: boolean;
  };

  let firstName: string;
  let lastName: string;
  let race: string;
  let gender: string;
  let age: number;
  let role: "citizen" | "homemaker";
  const draft = body.draft ? 1 : 0;

  if (body.random) {
    const r = rollRace();
    const g = rollGender();
    const a = rollAge();
    race = r;
    gender = g;
    age = a;
    firstName = pickFirstName(r, g);
    lastName = pickLastName(r);
    role = rollRole(a, g);
  } else {
    firstName = (body.firstName ?? "").trim() || "Unknown";
    lastName  = (body.lastName  ?? "").trim() || "Citizen";
    race   = body.race   ?? "human";
    gender = body.gender ?? "male";
    age    = Math.max(0, Math.min(120, typeof body.age === "number" ? body.age : 20));
    role   = body.role === "homemaker" ? "homemaker" : "citizen";
  }

  const inserted = db.insert(citizens).values({
    firstName,
    lastName,
    race,
    gender,
    age,
    status: "healthy",
    role,
    buildingId: null,
    spouseId:   null,
    npcId:      null,
    notes:      null,
    draft,
  }).returning().get();

  // Draft citizens shouldn't move the public population counter; only sync when published.
  if (!draft) syncPopulation();

  const cityRow = db.select().from(city).where(eq(city.id, 1)).get()!;
  if (!draft) {
    db.insert(townRecords).values({
      gameDate: cityRow.currentDate,
      realTs: new Date().toISOString(),
      type: "population",
      description: `${firstName} ${lastName} (${race}, ${gender}, age ${age}, ${role}) arrived in Leilon.`,
    }).run();
  }

  emitCityUpdate();

  return NextResponse.json({ ok: true, citizen: inserted });
}
