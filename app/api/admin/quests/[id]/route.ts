import { questCopy } from "@/lib/quest-fields";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { city, quests, townRecords } from "@/lib/schema";
import { emitCityUpdate } from "@/lib/sse";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const input = await req.json();
  const copy = questCopy(input);
  if (!copy) return NextResponse.json({error: "Invalid quest text."}, {status:400});
  const { status, title, dateAdded, expiresAfterDays, draft } = input as {
    status?: string;
    title?: string;
    dateAdded?: string;
    expiresAfterDays?: number | null;
    draft?: boolean;
  };

  const quest = db.select().from(quests).where(eq(quests.id, Number(id))).get();
  if (!quest) {
    return NextResponse.json({ error: "Quest not found." }, { status: 404 });
  }

  if (status !== undefined) {
    const validStatuses = ["active", "completed", "failed"];
    if (!validStatuses.includes(status)) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }
  }

  const validDate = dateAdded && /^\d{4}-\d{2}-\d{2}$/.test(dateAdded);
  const hasChanges = title?.trim() || Object.keys(copy).length || status !== undefined || validDate || expiresAfterDays !== undefined || draft !== undefined;
  if (!hasChanges) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  const newDraft = draft === undefined ? undefined : (draft ? 1 : 0);

  db.update(quests)
    .set({
      ...(title?.trim() ? { title: title.trim() } : {}),
      ...copy,
      ...(status !== undefined ? { status } : {}),
      ...(validDate ? { dateAdded: dateAdded! } : {}),
      ...(expiresAfterDays !== undefined ? { expiresAfterDays: expiresAfterDays ?? null } : {}),
      ...(newDraft !== undefined ? { draft: newDraft } : {}),
    })
    .where(eq(quests.id, Number(id)))
    .run();

  const cityRow = db.select().from(city).where(eq(city.id, 1)).get()!;
  if (status !== undefined) {
    db.insert(townRecords)
      .values({
        gameDate: cityRow.currentDate,
        realTs: new Date().toISOString(),
        type: "quest",
        description: `Quest "${title?.trim() ?? quest.title}" marked as ${status}.`,
      })
      .run();
  }
  // Publish event (draft 1 → 0)
  if (newDraft === 0 && quest.draft === 1) {
    db.insert(townRecords)
      .values({
        gameDate: cityRow.currentDate,
        realTs: new Date().toISOString(),
        type: "quest",
        description: `Quest added: "${title?.trim() ?? quest.title}".`,
      })
      .run();
  }

  emitCityUpdate();
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const quest = db.select().from(quests).where(eq(quests.id, Number(id))).get();
  if (!quest) {
    return NextResponse.json({ error: "Quest not found." }, { status: 404 });
  }

  db.delete(quests).where(eq(quests.id, Number(id))).run();

  const cityRow = db.select().from(city).where(eq(city.id, 1)).get()!;
  // Only mention deletion in the town log if it was visible to players.
  if (!quest.draft) {
    db.insert(townRecords)
      .values({
        gameDate: cityRow.currentDate,
        realTs: new Date().toISOString(),
        type: "quest",
        description: `Quest "${quest.title}" deleted.`,
      })
      .run();
  }

  emitCityUpdate();
  return NextResponse.json({ ok: true });
}
