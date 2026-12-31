import { readGoals, validGoals } from "@/lib/rebuilding";
import { NextRequest, NextResponse } from "next/server";
import { isDmAuthenticated } from "@/lib/auth";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { buildings, city, townRecords } from "@/lib/schema";
import { emitCityUpdate } from "@/lib/sse";
import { isWeather, seasons } from "@/lib/weather";
import { sanitizeMusicFilename } from "@/lib/music";

export async function GET() {
  if (!await isDmAuthenticated()) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const row = db.select({
    playerPassword:     city.playerPassword,
    hiddenBuildings:    city.hiddenBuildings,
    concealedBuildings: city.concealedBuildings,
    weather:            city.weather,
    stormActive:        city.stormActive,
    stormMessage:       city.stormMessage,
    musicTrack:         city.musicTrack,
    rebuildingVisible: city.rebuildingVisible,
    rebuildingGoals: city.rebuildingGoals,
    showWalkers: city.showWalkers,
    nightMode:          city.nightMode,
    locked:             city.locked,
    professionsEnabled: city.professionsEnabled,
  }).from(city).where(eq(city.id, 1)).get();

  return NextResponse.json({
    playerPassword:     row?.playerPassword     ?? null,
    hiddenBuildings:    JSON.parse(row?.hiddenBuildings    ?? "[]") as string[],
    concealedBuildings: JSON.parse(row?.concealedBuildings ?? "[]") as string[],
    weather:            row?.weather ?? "clear",
    stormActive:        (row?.stormActive ?? 0) === 1,
    stormMessage:       row?.stormMessage ?? "",
    musicTrack:         row?.musicTrack ?? null,
    rebuildingVisible: row?.rebuildingVisible === 1,
    rebuildingGoals: readGoals(row?.rebuildingGoals),
    showWalkers: row?.showWalkers === 1,
    nightMode:          (row?.nightMode ?? 0) === 1,
    locked:             (row?.locked ?? 0) === 1,
    professionsEnabled: row?.professionsEnabled === 1,
  });
}

export async function PATCH(req: NextRequest) {
  if (!await isDmAuthenticated()) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const body = (await req.json()) as {
    playerPassword?:     string;
    visibility?: { id:string; mode:string };
    hiddenBuildings?:    string[];
    concealedBuildings?: string[];
    seasonOverride?: unknown;
    weather?: unknown;
    stormActive?:        boolean;
    stormMessage?:       string;
    musicTrack?:         string | null;
    rebuildingVisible?: unknown;
    rebuildingGoals?: unknown;
    showWalkers?: boolean;
    nightMode?:          boolean;
    locked?:             boolean;
    professionsEnabled?: boolean;
  };

  const update: Record<string, unknown> = {};
  if (body.rebuildingVisible !== undefined) {
    if (typeof body.rebuildingVisible !== "boolean") return NextResponse.json({error:"Invalid visibility"}, {status:400});
    update.rebuildingVisible = Number(body.rebuildingVisible);
  }
  if (body.rebuildingGoals !== undefined) {
    if (!validGoals(body.rebuildingGoals)) return NextResponse.json({error:"Invalid rebuilding goals"}, {status:400});
    update.rebuildingGoals = JSON.stringify(body.rebuildingGoals);
  }
  if (body.professionsEnabled !== undefined) {
    if (typeof body.professionsEnabled !== "boolean") return NextResponse.json({ error: "Invalid professions setting" }, { status: 400 });
    update.professionsEnabled = body.professionsEnabled ? 1 : 0;
  }

  if (body.playerPassword !== undefined) {
    update.playerPassword = body.playerPassword.trim() || null;
  }
  if (body.hiddenBuildings !== undefined) {
    update.hiddenBuildings = JSON.stringify(body.hiddenBuildings);
  }
  if (body.concealedBuildings !== undefined) {
    update.concealedBuildings = JSON.stringify(body.concealedBuildings);
  }
  if (body.seasonOverride !== undefined) {
    if (body.seasonOverride !== null && !seasons.some(s => s.start === body.seasonOverride))
      return NextResponse.json({error:"Invalid season"}, {status:400});
    update.seasonOverride = body.seasonOverride;
  }
  if (body.weather !== undefined) {
    if (!isWeather(body.weather)) return NextResponse.json({ error: "Invalid weather" }, { status: 400 });
    update.weather = body.weather;
  }
  if (body.stormActive !== undefined) {
    update.stormActive = body.stormActive ? 1 : 0;
  }
  if (body.stormMessage !== undefined) {
    update.stormMessage = body.stormMessage;
  }
  if (body.showWalkers !== undefined) {
    if (typeof body.showWalkers !== "boolean") return NextResponse.json({ error: "Invalid walking citizen setting" }, { status: 400 });
    update.showWalkers = body.showWalkers ? 1 : 0;
  }
  if (body.nightMode !== undefined) {
    update.nightMode = body.nightMode ? 1 : 0;
  }
  if (body.locked !== undefined) {
    update.locked = body.locked ? 1 : 0;
  }
  if (body.musicTrack !== undefined) {
    if (body.musicTrack === null || body.musicTrack === "") {
      update.musicTrack = null;
    } else {
      const safe = sanitizeMusicFilename(body.musicTrack);
      if (!safe) {
        return NextResponse.json({ error: "Invalid music track filename." }, { status: 400 });
      }
      update.musicTrack = safe;
    }
  }
  const visibility = body.visibility;
  if (visibility !== undefined && (!visibility || typeof visibility.id!=="string" ||
      !["visible","hidden","concealed"].includes(visibility.mode) ||
      !db.select({id:buildings.id}).from(buildings).where(eq(buildings.id,visibility.id)).get())) {
    return NextResponse.json({error:"Invalid building visibility."},{status:400});
  }
  if (!visibility && Object.keys(update).length === 0) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  db.transaction((tx) => {
    const current = tx.select().from(city).where(eq(city.id, 1)).get()!;
    if (visibility) {
      for (const [field,mode] of [["hiddenBuildings","hidden"],["concealedBuildings","concealed"]] as const) {
        const ids = new Set<string>(JSON.parse(current[field]));
        if (visibility.mode===mode) ids.add(visibility.id);
        else ids.delete(visibility.id);
        update[field]=JSON.stringify([...ids]);
      }
    }
    if (body.professionsEnabled === true) update.experienceThroughDate = [current.currentDate, current.experienceThroughDate ?? ""].sort().at(-1);
    tx.update(city).set(update).where(eq(city.id, 1)).run();
    if (body.professionsEnabled !== undefined && current.professionsEnabled !== update.professionsEnabled) {
      tx.insert(townRecords).values({ gameDate: current.currentDate, realTs: new Date().toISOString(), type: "population", description: `DM ${body.professionsEnabled ? "enabled" : "disabled"} citizen trades and experience progression.` }).run();
    }
  });

  emitCityUpdate();
  return NextResponse.json({ ok: true });
}
