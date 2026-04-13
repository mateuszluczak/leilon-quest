import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { city } from "@/lib/schema";

export async function GET() {
  const row = db.select({
    playerPassword:     city.playerPassword,
    hiddenBuildings:    city.hiddenBuildings,
    concealedBuildings: city.concealedBuildings,
    stormActive:        city.stormActive,
    stormMessage:       city.stormMessage,
  }).from(city).where(eq(city.id, 1)).get();

  return NextResponse.json({
    playerPassword:     row?.playerPassword     ?? null,
    hiddenBuildings:    JSON.parse(row?.hiddenBuildings    ?? "[]") as string[],
    concealedBuildings: JSON.parse(row?.concealedBuildings ?? "[]") as string[],
    stormActive:        (row?.stormActive ?? 0) === 1,
    stormMessage:       row?.stormMessage ?? "",
  });
}

export async function PATCH(req: NextRequest) {
  const body = (await req.json()) as {
    playerPassword?:     string;
    hiddenBuildings?:    string[];
    concealedBuildings?: string[];
    stormActive?:        boolean;
    stormMessage?:       string;
  };

  const update: Record<string, unknown> = {};

  if (body.playerPassword !== undefined) {
    update.playerPassword = body.playerPassword.trim() || null;
  }
  if (body.hiddenBuildings !== undefined) {
    update.hiddenBuildings = JSON.stringify(body.hiddenBuildings);
  }
  if (body.concealedBuildings !== undefined) {
    update.concealedBuildings = JSON.stringify(body.concealedBuildings);
  }
  if (body.stormActive !== undefined) {
    update.stormActive = body.stormActive ? 1 : 0;
  }
  if (body.stormMessage !== undefined) {
    update.stormMessage = body.stormMessage;
  }
  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db.update(city).set(update as any).where(eq(city.id, 1)).run();

  return NextResponse.json({ ok: true });
}
