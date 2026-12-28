import { emitCityUpdate } from "@/lib/sse";
import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { townRecords } from "@/lib/schema";

export async function GET() {
  const records = db
    .select()
    .from(townRecords)
    .orderBy(desc(townRecords.gameDate), desc(townRecords.id))
    .all();

  return NextResponse.json({ records });
}

export async function POST(req: NextRequest) {
  const { gameDate, description, type = "dm_note" } = (await req.json()) as {
    gameDate: string;
    description: string;
    type?: string;
  };

  if (!gameDate || !/^\d{4}-\d{2}-\d{2}$/.test(gameDate)) {
    return NextResponse.json({ error: "Invalid or missing date." }, { status: 400 });
  }
  if (!description?.trim()) {
    return NextResponse.json({ error: "Description is required." }, { status: 400 });
  }

  const result = db
    .insert(townRecords)
    .values({
      gameDate,
      realTs: new Date().toISOString(),
      type,
      description: description.trim(),
    })
    .run();

  emitCityUpdate();
  return NextResponse.json({ ok: true, id: result.lastInsertRowid });
}
