import { NextResponse } from "next/server";
import { isDmAuthenticated } from "@/lib/auth";
import { and, desc, eq, lt, notInArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { linkGazette } from "@/lib/quest-mentions";
import { citizens, quests, townRecords } from "@/lib/schema";

export async function GET(request: Request) {
  const isDm = await isDmAuthenticated();
  const params = request?.url ? new URL(request.url).searchParams : undefined;
  const latest = params?.has("latest");
  const excluded = isDm ? [] : ["experience", "relationships"];
  if (latest) excluded.push("time_advance");
  const allowed = excluded.length ? notInArray(townRecords.type, excluded) : undefined;
  const records = db
    .select()
    .from(townRecords)
    .where(allowed)
    .orderBy(desc(townRecords.gameDate), desc(townRecords.id))
    .limit(latest ? 4 : 100)
    .all();
  // Keep the four latest headlines, extending the list for a busy day.
  if (latest && records.length === 4 && records[0].gameDate === records[3].gameDate) {
    const rest = db.select().from(townRecords)
      .where(and(allowed, eq(townRecords.gameDate, records[0].gameDate), lt(townRecords.id, records[3].id)))
      .orderBy(desc(townRecords.id)).all();
    records.push(...rest);
  }
  if (!params?.has("links")) return NextResponse.json({ records });
  const residents = db.select({
    id: citizens.id, firstName: citizens.firstName, lastName: citizens.lastName,
    draft: citizens.draft, concealed: citizens.concealed,
  }).from(citizens).all();
  return NextResponse.json(linkGazette(records, db.select().from(quests).all(), residents, isDm));
}
