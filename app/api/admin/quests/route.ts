import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { city, quests, townRecords } from "@/lib/schema";
import { emitCityUpdate } from "@/lib/sse";

export async function POST(req: NextRequest) {
  const { title, description, dateAdded, expiresAfterDays, draft } = (await req.json()) as {
    title: string;
    description: string;
    dateAdded?: string;
    expiresAfterDays?: number | null;
    draft?: boolean;
  };

  if (!title?.trim()) {
    return NextResponse.json({ error: "Title is required." }, { status: 400 });
  }

  const cityRow = db.select().from(city).where(eq(city.id, 1)).get()!;
  const resolvedDate = dateAdded && /^\d{4}-\d{2}-\d{2}$/.test(dateAdded)
    ? dateAdded
    : cityRow.currentDate;

  const draftFlag = draft ? 1 : 0;

  const inserted = db
    .insert(quests)
    .values({
      title: title.trim(),
      description: description?.trim() ?? "",
      status: "active",
      dateAdded: resolvedDate,
      expiresAfterDays: expiresAfterDays ?? null,
      draft: draftFlag,
    })
    .returning()
    .get();

  if (!draftFlag) {
    db.insert(townRecords)
      .values({
        gameDate: cityRow.currentDate,
        realTs: new Date().toISOString(),
        type: "quest",
        description: `Quest added: "${title.trim()}".`,
      })
      .run();
  }

  emitCityUpdate();
  return NextResponse.json({ quest: inserted });
}
