import { readLand } from "@/lib/plots";
import { farmPosts, gatePost } from "@/lib/gates";
import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { buildings, citizens, city } from "@/lib/schema";
import { canWork, holdsWorkerSlot } from "@/lib/names";
import { workplaceBlueprint, type Level } from "@/lib/game-data";
import { emitCityUpdate } from "@/lib/sse";
import { isDmAuthenticated, isPlayerAuthenticated } from "@/lib/auth";
import { isCityLocked, CITY_LOCKED_MESSAGE } from "@/lib/lock";

export async function PATCH(req: NextRequest) {
  if (!await isPlayerAuthenticated()) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }
  if (isCityLocked() && !(await isDmAuthenticated())) {
    return NextResponse.json({ error: CITY_LOCKED_MESSAGE }, { status: 423 });
  }

  const body = (await req.json()) as {
    buildingId: string;
    action: "set_workers";
    workers?: number;
  };

  const { buildingId, action } = body;

  if (action === "set_workers") {
    if(typeof buildingId!=="string") return NextResponse.json({error:"Invalid building"},{status:400});
    const blueprint = workplaceBlueprint(buildingId);
    if (!blueprint) {
      return NextResponse.json({ error: "Unknown building" }, { status: 400 });
    }
    const building = buildingId === "palisade"
      ? gatePost(db.select().from(city).where(eq(city.id, 1)).get()?.palisadeLevel ?? 0)
      : buildingId.startsWith("farm-") ? farmPosts(db.select().from(city).where(eq(city.id,1)).get()?.plotState).find(f=>f.id===buildingId)
      : db.select().from(buildings).where(eq(buildings.id, buildingId)).get();
    if (!building) {
      return NextResponse.json({ error: "Building not found" }, { status: 404 });
    }
    const stats = blueprint[building.level as Level];


    const posted = db.select().from(citizens)
      .where(eq(citizens.buildingId, buildingId))
      .all().filter(holdsWorkerSlot);
    const assigned = posted.filter(canWork);
    const reserved = posted.length - assigned.length;
    const target = Math.max(0, Math.min(stats.workersMax - reserved, body.workers ?? 0));

    if (buildingId === "builders_guild" && target < assigned.length) {
      const construction = db.select().from(buildings).where(isNotNull(buildings.upgradeEndDate)).get() ?? (readLand(db.select().from(city).where(eq(city.id,1)).get()?.plotState).project ? {name:"Housing"} : null);
      if (construction) {
        return NextResponse.json(
          { error: `Builders are locked while ${construction.name} is under construction.` },
          { status: 409 }
        );
      }
    }

    if (target < assigned.length) {
      const toUnassign = assigned.slice(target);
      for (const c of toUnassign) {
        db.update(citizens).set({ buildingId: null }).where(eq(citizens.id, c.id)).run();
      }
    } else if (target > assigned.length) {
      const needed = target - assigned.length;
      const freeCitizens = db.select().from(citizens)
        .where(and(eq(citizens.role, "citizen"), isNull(citizens.buildingId)))
        .all()
        .filter(canWork)
        .slice(0, needed);
      for (const c of freeCitizens) {
        db.update(citizens).set({ buildingId }).where(eq(citizens.id, c.id)).run();
      }
    }

    const actual = db.select().from(citizens)
      .where(eq(citizens.buildingId, buildingId))
      .all().filter(canWork).length;
    if (buildingId !== "palisade") db.update(buildings).set({ workers: actual }).where(eq(buildings.id, buildingId)).run();

    emitCityUpdate();
    return NextResponse.json({ ok: true, workers: actual });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
