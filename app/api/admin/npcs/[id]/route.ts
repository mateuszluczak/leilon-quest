import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { city, npcs, townRecords } from "@/lib/schema";
import { emitCityUpdate } from "@/lib/sse";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { name, role, description, portrait, deceased, deceasedDate } = (await req.json()) as {
    name?: string;
    role?: string;
    description?: string;
    portrait?: string | null;
    deceased?: boolean;
    deceasedDate?: string | null;
  };

  const npc = db.select().from(npcs).where(eq(npcs.id, Number(id))).get();
  if (!npc) {
    return NextResponse.json({ error: "NPC not found." }, { status: 404 });
  }

  db.update(npcs)
    .set({
      ...(name?.trim() ? { name: name.trim() } : {}),
      ...(role?.trim() ? { role: role.trim() } : {}),
      ...(description !== undefined ? { description: description.trim() } : {}),
      ...(portrait !== undefined ? { portrait: portrait?.trim() || null } : {}),
      ...(deceased !== undefined ? { deceased: deceased ? 1 : 0 } : {}),
      ...(deceasedDate !== undefined ? { deceasedDate: deceasedDate || null } : {}),
    })
    .where(eq(npcs.id, Number(id)))
    .run();

  // Log notable death to town records
  if (deceased === true && !npc.deceased) {
    const cityRow = db.select().from(city).where(eq(city.id, 1)).get();
    if (cityRow) {
      db.insert(townRecords)
        .values({
          gameDate: cityRow.currentDate,
          realTs: new Date().toISOString(),
          type: "npc",
          description: `${npc.name} (${npc.role}) has passed away.`,
        })
        .run();
    }
  }

  emitCityUpdate();
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const npc = db.select().from(npcs).where(eq(npcs.id, Number(id))).get();
  if (!npc) {
    return NextResponse.json({ error: "NPC not found." }, { status: 404 });
  }

  db.delete(npcs).where(eq(npcs.id, Number(id))).run();
  emitCityUpdate();
  return NextResponse.json({ ok: true });
}
