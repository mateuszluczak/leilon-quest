import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { townRecords } from "@/lib/schema";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { gameDate, description, descriptionPl, type } = (await req.json()) as {
    gameDate?: string;
    description?: string;
    descriptionPl?: string;
    type?: string;
  };

  const record = db.select().from(townRecords).where(eq(townRecords.id, Number(id))).get();
  if (!record) {
    return NextResponse.json({ error: "Record not found." }, { status: 404 });
  }

  const validDate = gameDate && /^\d{4}-\d{2}-\d{2}$/.test(gameDate);
  const validDesc = !!description?.trim();
  const validType = !!type?.trim();

  if (!validDate && !validDesc && !validType) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  db.update(townRecords)
    .set({
      ...(validDate  ? { gameDate: gameDate! }          : {}),
      ...(validDesc  ? { description: description!.trim() } : {}),
      ...(typeof descriptionPl==="string" && descriptionPl.trim() ? {descriptionPl:descriptionPl.trim()} : {}),
      ...(validType  ? { type: type!.trim() }            : {}),
    })
    .where(eq(townRecords.id, Number(id)))
    .run();
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const record = db.select().from(townRecords).where(eq(townRecords.id, Number(id))).get();
  if (!record) {
    return NextResponse.json({ error: "Record not found." }, { status: 404 });
  }

  db.delete(townRecords).where(eq(townRecords.id, Number(id))).run();
  return NextResponse.json({ ok: true });
}
