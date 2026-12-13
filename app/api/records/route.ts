import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { townRecords } from "@/lib/schema";

export async function GET() {
  const records = db
    .select()
    .from(townRecords)
    .orderBy(desc(townRecords.gameDate), desc(townRecords.id))
    .limit(100)
    .all();
  return NextResponse.json({ records });
}
