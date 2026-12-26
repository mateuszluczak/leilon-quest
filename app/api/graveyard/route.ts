import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { citizens } from "@/lib/schema";

export async function GET() {
  const totalDeceased = db
    .select({ n: sql<number>`count(*)` })
    .from(citizens)
    .where(and(eq(citizens.status, "dead"), eq(citizens.draft, 0)))
    .get()?.n ?? 0;

  const deceasedNotables = db
    .select()
    .from(citizens)
    .where(and(eq(citizens.status, "dead"), eq(citizens.draft, 0), eq(citizens.role, "notable")))
    .all()
    .map((c) => ({
      id: c.id,
      name: `${c.firstName} ${c.lastName}`,
      role: c.npcRole ?? null,
      description: c.description ?? null,
      descriptionPl: c.descriptionPl ?? null,
      gender: c.gender,
      portrait: c.portrait ?? null,
      deceasedDate: c.deceasedDate ?? null,
    }));

  return NextResponse.json({ totalDeceased, deceasedNpcs: deceasedNotables });
}
