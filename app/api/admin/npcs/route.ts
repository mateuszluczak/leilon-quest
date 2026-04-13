import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { npcs } from "@/lib/schema";
import { emitCityUpdate } from "@/lib/sse";

export async function POST(req: NextRequest) {
  const { buildingId, name, role, description, portrait } = (await req.json()) as {
    buildingId: string;
    name: string;
    role: string;
    description: string;
    portrait?: string;
  };

  if (!buildingId || !name?.trim() || !role?.trim()) {
    return NextResponse.json({ error: "buildingId, name, and role are required." }, { status: 400 });
  }

  const inserted = db
    .insert(npcs)
    .values({
      buildingId,
      name: name.trim(),
      role: role.trim(),
      description: description?.trim() ?? "",
      portrait: portrait?.trim() || null,
    })
    .returning()
    .get();

  emitCityUpdate();
  return NextResponse.json({ npc: inserted });
}
