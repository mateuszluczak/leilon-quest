import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/lib/db";
import { quests } from "@/lib/schema";

export async function GET() {
  const all = db.select().from(quests).orderBy(asc(quests.dateAdded), asc(quests.id)).all();
  return NextResponse.json({ quests: all });
}
