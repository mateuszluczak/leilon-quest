import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { city, quests, townRecords } from "@/lib/schema";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { status, title, description, dateAdded, expiresAfterDays } = (await req.json()) as {
    status?: string;
    title?: string;
    description?: string;
    dateAdded?: string;
    expiresAfterDays?: number | null;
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
  const hasChanges = title?.trim() || description !== undefined || status !== undefined || validDate || expiresAfterDays !== undefined;
  if (!hasChanges) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  db.update(quests)
    .set({
      ...(title?.trim() ? { title: title.trim() } : {}),
      ...(description !== undefined ? { description: description.trim() } : {}),
      ...(status !== undefined ? { status } : {}),
      ...(validDate ? { dateAdded: dateAdded! } : {}),
      ...(expiresAfterDays !== undefined ? { expiresAfterDays: expiresAfterDays ?? null } : {}),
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
  db.insert(townRecords)
    .values({
      gameDate: cityRow.currentDate,
      realTs: new Date().toISOString(),
      type: "quest",
      description: `Quest "${quest.title}" deleted.`,
    })
    .run();

  return NextResponse.json({ ok: true });
}
