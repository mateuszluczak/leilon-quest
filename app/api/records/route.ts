import { NextResponse } from "next/server";
import { isDmAuthenticated } from "@/lib/auth";
import { desc, notInArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { townRecords } from "@/lib/schema";

export async function GET() {
  const isDm = await isDmAuthenticated();
  const records = db
    .select()
    .from(townRecords)
    .where(isDm ? undefined : notInArray(townRecords.type, ["experience", "relationships"]))
    .orderBy(desc(townRecords.gameDate), desc(townRecords.id))
    .limit(100)
    .all();
  return NextResponse.json({ records });
}
