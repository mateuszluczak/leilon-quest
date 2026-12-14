import { linkQuests } from "@/lib/quest-mentions";
import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/lib/db";
import { citizens, quests } from "@/lib/schema";
import { isDmAuthenticated } from "@/lib/auth";

export async function GET() {
  const all = db.select().from(quests).orderBy(asc(quests.dateAdded), asc(quests.id)).all();
  const isDm = await isDmAuthenticated();
  const residents = db.select({
    id: citizens.id, firstName: citizens.firstName, lastName: citizens.lastName,
    draft: citizens.draft, concealed: citizens.concealed,
  }).from(citizens).all();
  const visible = isDm ? all : all.filter((q) => q.draft !== 1);
  return NextResponse.json({ quests: linkQuests(visible, residents, isDm) });
}
