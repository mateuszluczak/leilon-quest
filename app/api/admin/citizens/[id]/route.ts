import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNotNull, ne, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { buildings, citizens, citizenParents, citizenSiblings, city, population, townRecords } from "@/lib/schema";
import { BUILDING_BLUEPRINTS, type Level } from "@/lib/game-data";
import { canWork } from "@/lib/names";
import { emitCityUpdate } from "@/lib/sse";

/**
 * Returns the building currently under construction, if any. Used to lock the
 * builders_guild crew in place while an upgrade is in progress.
 */
function buildingUnderConstruction() {
  return db.select().from(buildings).where(isNotNull(buildings.upgradeEndDate)).get() ?? null;
}

// Re-counts healthy, non-away workers for a building and syncs buildings.workers / notableWorkers
function syncWorkers(buildingId: string) {
  const assigned = db
    .select()
    .from(citizens)
    .where(
      and(
        eq(citizens.buildingId, buildingId),
        eq(citizens.status, "healthy"),
        eq(citizens.away, 0)
      )
    )
    .all();
  const count         = assigned.filter(canWork).length;
  const notableCount  = assigned.filter((c) => c.role === "notable" && c.draft !== 1).length;
  db.update(buildings).set({ workers: count, notableWorkers: notableCount }).where(eq(buildings.id, buildingId)).run();
}

// Keeps population row and city.population in sync with citizens table
function syncPopulation() {
  const alive = db.select().from(citizens).where(ne(citizens.status, "dead")).all();
  const healthy = alive.filter((c) => c.status === "healthy").length;
  const injured = alive.filter((c) => c.status === "injured").length;
  const total = alive.length;
  db
    .insert(population)
    .values({ id: 1, healthy, injured })
    .onConflictDoUpdate({ target: population.id, set: { healthy, injured } })
    .run();
  db.update(city).set({ population: total }).where(eq(city.id, 1)).run();
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const citizenId = parseInt(id, 10);
  if (isNaN(citizenId)) {
    return NextResponse.json({ error: "Invalid citizen id" }, { status: 400 });
  }

  const citizen = db.select().from(citizens).where(eq(citizens.id, citizenId)).get();
  if (!citizen) {
    return NextResponse.json({ error: "Citizen not found" }, { status: 404 });
  }

  const body = await req.json() as {
    action: "assign" | "unassign" | "set_status" | "banish" | "decease" | "treat" | "edit" | "set_notable" | "toggle_concealed" | "toggle_away" | "set_draft";
    buildingId?: string;
    status?: string;
    firstName?: string;
    lastName?: string;
    race?: string;
    gender?: string;
    age?: number;
    notes?: string | null;
    npcRole?: string | null;
    description?: string | null;
    portrait?: string | null;
    draft?: boolean;
  };

  // edit is allowed on deceased citizens; all other actions require the citizen to be alive
  if (body.action !== "edit" && citizen.status === "dead") {
    return NextResponse.json({ error: "Citizen is already deceased." }, { status: 400 });
  }

  const cityRow = db.select().from(city).where(eq(city.id, 1)).get()!;

  // ── assign ────────────────────────────────────────────────────
  if (body.action === "assign") {
    const { buildingId } = body;
    if (!buildingId) {
      return NextResponse.json({ error: "buildingId required" }, { status: 400 });
    }

    if (citizen.buildingId === "builders_guild" && buildingId !== "builders_guild") {
      const construction = buildingUnderConstruction();
      if (construction) {
        return NextResponse.json(
          { error: `Builders are locked while ${construction.name} is under construction.` },
          { status: 409 }
        );
      }
    }

    const isNotable = citizen.role === "notable";

    if (!isNotable && !canWork(citizen)) {
      return NextResponse.json(
        { error: "This citizen cannot be assigned to work (injured or too young/old)." },
        { status: 400 }
      );
    }

    const building = db.select().from(buildings).where(eq(buildings.id, buildingId)).get();
    if (!building || building.level === "ruined") {
      return NextResponse.json({ error: "Building not found or ruined." }, { status: 400 });
    }

    if (!isNotable) {
      const bp = BUILDING_BLUEPRINTS[buildingId];
      if (!bp) {
        return NextResponse.json({ error: "Building has no blueprint." }, { status: 400 });
      }
      const stats = bp[building.level as Level];
      if (stats.workersMax === 0) {
        return NextResponse.json({ error: "This building does not accept workers." }, { status: 400 });
      }
      const currentWorkers = db
        .select()
        .from(citizens)
        .where(eq(citizens.buildingId, buildingId))
        .all().filter(canWork).length;
      if (currentWorkers >= stats.workersMax) {
        return NextResponse.json(
          { error: `${building.name} is full (${currentWorkers}/${stats.workersMax} workers).` },
          { status: 400 }
        );
      }
    }

    const oldBuildingId = citizen.buildingId;
    db.update(citizens).set({ buildingId }).where(eq(citizens.id, citizenId)).run();
    if (oldBuildingId && oldBuildingId !== buildingId) syncWorkers(oldBuildingId);
    syncWorkers(buildingId);
    emitCityUpdate();
    return NextResponse.json({ ok: true });
  }

  // ── unassign ──────────────────────────────────────────────────
  if (body.action === "unassign") {
    if (citizen.buildingId === "builders_guild") {
      const construction = buildingUnderConstruction();
      if (construction) {
        return NextResponse.json(
          { error: `Builders are locked while ${construction.name} is under construction.` },
          { status: 409 }
        );
      }
    }
    const oldBuildingId = citizen.buildingId;
    db.update(citizens).set({ buildingId: null }).where(eq(citizens.id, citizenId)).run();
    if (oldBuildingId) syncWorkers(oldBuildingId);
    emitCityUpdate();
    return NextResponse.json({ ok: true });
  }

  // ── set_status ────────────────────────────────────────────────
  if (body.action === "set_status") {
    const newStatus = body.status as "healthy" | "injured";
    if (newStatus !== "healthy" && newStatus !== "injured") {
      return NextResponse.json({ error: "status must be healthy or injured" }, { status: 400 });
    }
    const oldBuildingId = citizen.buildingId;
    // Injured citizens can't work — unassign them
    const newBuildingId = newStatus === "injured" ? null : citizen.buildingId;
    db.update(citizens).set({ status: newStatus, buildingId: newBuildingId }).where(eq(citizens.id, citizenId)).run();
    if (oldBuildingId) syncWorkers(oldBuildingId);
    syncPopulation();
    emitCityUpdate();
    return NextResponse.json({ ok: true });
  }

  // ── banish ────────────────────────────────────────────────────
  if (body.action === "banish") {
    const oldBuildingId = citizen.buildingId;
    db.update(citizens).set({ status: "dead", buildingId: null, deceasedDate: cityRow.currentDate }).where(eq(citizens.id, citizenId)).run();
    if (oldBuildingId) syncWorkers(oldBuildingId);
    syncPopulation();
    db.insert(townRecords).values({
      gameDate: cityRow.currentDate,
      realTs: new Date().toISOString(),
      type: "population",
      description: `${citizen.firstName} ${citizen.lastName} was banished from Leilon.`,
    }).run();
    emitCityUpdate();
    return NextResponse.json({ ok: true });
  }

  // ── decease ───────────────────────────────────────────────────
  if (body.action === "decease") {
    const oldBuildingId = citizen.buildingId;
    db.update(citizens).set({ status: "dead", buildingId: null, deceasedDate: cityRow.currentDate }).where(eq(citizens.id, citizenId)).run();
    if (oldBuildingId) syncWorkers(oldBuildingId);
    syncPopulation();
    db.insert(townRecords).values({
      gameDate: cityRow.currentDate,
      realTs: new Date().toISOString(),
      type: "population",
      description: `${citizen.firstName} ${citizen.lastName} has died.`,
    }).run();
    emitCityUpdate();
    return NextResponse.json({ ok: true });
  }

  // ── treat ─────────────────────────────────────────────────────
  if (body.action === "treat") {
    if (citizen.status !== "injured") {
      return NextResponse.json({ error: "Citizen is not injured." }, { status: 400 });
    }
    const temple = db.select().from(buildings).where(eq(buildings.id, "temple")).get();
    const templeLevel = (temple?.level ?? "ruined") as Level;
    const healChance = templeLevel === "level_2" ? 0.8 : templeLevel === "level_1" ? 0.6 : 0;
    if (healChance === 0) {
      return NextResponse.json({ error: "The temple must be restored before treating citizens." }, { status: 400 });
    }
    const healed = Math.random() < healChance;
    const newStatus = healed ? "healthy" : "dead";
    db.update(citizens).set({
      status: newStatus,
      buildingId: null,
      ...(newStatus === "dead" ? { deceasedDate: cityRow.currentDate } : {}),
    }).where(eq(citizens.id, citizenId)).run();
    syncPopulation();
    db.insert(townRecords).values({
      gameDate: cityRow.currentDate,
      realTs: new Date().toISOString(),
      type: "population",
      description: healed
        ? `${citizen.firstName} ${citizen.lastName} recovered after treatment at the temple.`
        : `${citizen.firstName} ${citizen.lastName} died despite treatment at the temple.`,
    }).run();
    emitCityUpdate();
    return NextResponse.json({ ok: true, healed, newStatus });
  }

  // ── set_notable ───────────────────────────────────────────────
  if (body.action === "set_notable") {
    const newRole = citizen.role === "notable" ? "citizen" : "notable";
    const updates: Record<string, unknown> = { role: newRole };
    if (newRole === "citizen") {
      // Clear notable fields when demoting
      updates.npcRole = null;
      updates.description = null;
      updates.portrait = null;
    }
    db.update(citizens).set(updates).where(eq(citizens.id, citizenId)).run();
    emitCityUpdate();
    return NextResponse.json({ ok: true });
  }

  // ── edit ──────────────────────────────────────────────────────
  if (body.action === "edit") {
    const updates: Record<string, unknown> = {};
    if (typeof body.firstName === "string" && body.firstName.trim()) updates.firstName = body.firstName.trim();
    if (typeof body.lastName  === "string" && body.lastName.trim())  updates.lastName  = body.lastName.trim();
    if (body.race   && ["human","dwarf","half-elf","halfling","lizardfolk","tiefling"].includes(body.race)) updates.race = body.race;
    if (body.gender && ["male","female"].includes(body.gender))  updates.gender = body.gender;
    if (typeof body.age === "number" && body.age >= 0 && body.age <= 500) updates.age = body.age;
    if (body.notes !== undefined)       updates.notes       = body.notes ?? null;
    if (body.npcRole !== undefined)     updates.npcRole     = body.npcRole?.trim() || null;
    if (body.description !== undefined) updates.description = body.description?.trim() || null;
    if (body.portrait !== undefined)    updates.portrait    = body.portrait?.trim() || null;
    if (Object.keys(updates).length > 0) {
      db.update(citizens).set(updates).where(eq(citizens.id, citizenId)).run();
    }
    emitCityUpdate();
    return NextResponse.json({ ok: true });
  }

  // ── toggle_concealed ─────────────────────────────────────────
  if (body.action === "toggle_concealed") {
    db.update(citizens).set({ concealed: citizen.concealed ? 0 : 1 }).where(eq(citizens.id, citizenId)).run();
    emitCityUpdate();
    return NextResponse.json({ ok: true });
  }

  // ── set_draft ─────────────────────────────────────────────────
  if (body.action === "set_draft") {
    const newDraft = body.draft ? 1 : 0;
    if (newDraft === citizen.draft) {
      return NextResponse.json({ ok: true });
    }
    db.update(citizens).set({ draft: newDraft }).where(eq(citizens.id, citizenId)).run();
    syncPopulation();
    if (newDraft === 0) {
      db.insert(townRecords).values({
        gameDate: cityRow.currentDate,
        realTs: new Date().toISOString(),
        type: "population",
        description: `${citizen.firstName} ${citizen.lastName} arrived in Leilon.`,
      }).run();
    }
    emitCityUpdate();
    return NextResponse.json({ ok: true });
  }

  // ── toggle_away ───────────────────────────────────────────────
  if (body.action === "toggle_away") {
    const newAway = citizen.away ? 0 : 1;
    if (newAway === 1 && citizen.buildingId === "builders_guild") {
      const construction = buildingUnderConstruction();
      if (construction) {
        return NextResponse.json(
          { error: `Builders are locked while ${construction.name} is under construction.` },
          { status: 409 }
        );
      }
    }
    // Away keeps the previous posting but reserves no seat. Never displace a replacement.
    let buildingId = citizen.buildingId;
    if (!newAway && buildingId && canWork({ ...citizen, away: 0 })) {
      const building = db.select().from(buildings).where(eq(buildings.id, buildingId)).get();
      const capacity = building ? BUILDING_BLUEPRINTS[buildingId]?.[building.level as Level]?.workersMax ?? 0 : 0;
      const occupied = db.select().from(citizens).where(eq(citizens.buildingId, buildingId)).all().filter(canWork).length;
      if (occupied >= capacity) buildingId = null;
    }
    db.update(citizens).set({ away: newAway, buildingId }).where(eq(citizens.id, citizenId)).run();
    // Re-sync worker count for their current building
    if (citizen.buildingId) syncWorkers(citizen.buildingId);
    emitCityUpdate();
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const citizenId = parseInt(id, 10);
  if (isNaN(citizenId)) {
    return NextResponse.json({ error: "Invalid citizen id" }, { status: 400 });
  }

  const citizen = db.select().from(citizens).where(eq(citizens.id, citizenId)).get();
  if (!citizen) {
    return NextResponse.json({ error: "Citizen not found" }, { status: 404 });
  }

  const oldBuildingId = citizen.buildingId;
  db.transaction((tx) => {
    tx.delete(citizenParents).where(or(eq(citizenParents.parentId, citizenId), eq(citizenParents.childId, citizenId))).run();
    tx.delete(citizenSiblings).where(or(eq(citizenSiblings.firstId, citizenId), eq(citizenSiblings.secondId, citizenId))).run();
    tx.update(citizens).set({ spouseId: null }).where(eq(citizens.spouseId, citizenId)).run();
    tx.delete(citizens).where(eq(citizens.id, citizenId)).run();
  });
  if (oldBuildingId) syncWorkers(oldBuildingId);
  syncPopulation();
  emitCityUpdate();
  return NextResponse.json({ ok: true });
}
