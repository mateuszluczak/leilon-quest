import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/lib/db";
import { quests } from "@/lib/schema";
import { isDmAuthenticated } from "@/lib/auth";

export async function GET() {
  const all = db.select().from(quests).orderBy(asc(quests.dateAdded), asc(quests.id)).all();
  const visible = (await isDmAuthenticated()) ? all : all.filter((q) => q.draft !== 1);
  return NextResponse.json({ quests: visible });
}
