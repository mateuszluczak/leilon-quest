import { NextResponse } from "next/server";
import { isDmAuthenticated } from "@/lib/auth";
import { desc, notInArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { linkGazette } from "@/lib/quest-mentions";
import { citizens, quests, townRecords } from "@/lib/schema";

export async function GET(request: Request) {
  const isDm = await isDmAuthenticated();
  const records = db
    .select()
    .from(townRecords)
    .where(isDm ? undefined : notInArray(townRecords.type, ["experience", "relationships"]))
    .orderBy(desc(townRecords.gameDate), desc(townRecords.id))
    .limit(100)
    .all();
  if (!request?.url || !new URL(request.url).searchParams.has("links")) return NextResponse.json({ records });
  const residents = db.select({
    id: citizens.id, firstName: citizens.firstName, lastName: citizens.lastName,
    draft: citizens.draft, concealed: citizens.concealed,
  }).from(citizens).all();
  return NextResponse.json(linkGazette(records, db.select().from(quests).all(), residents, isDm));
}
