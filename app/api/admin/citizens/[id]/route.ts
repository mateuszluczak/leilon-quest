import { readLand } from "@/lib/plots";
import { farmPosts, gatePost, PALISADE_PROJECT } from "@/lib/gates";
import { isDmAuthenticated } from "@/lib/auth";
import { isWorker, RACES, recoveryPercent } from "@/lib/traits";
import { NextRequest, NextResponse } from "next/server";
import { eq, isNotNull, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { buildings, citizens, citizenParents, citizenSiblings, city, townRecords } from "@/lib/schema";
import { workplaceBlueprint, type Level } from "@/lib/game-data";
import { canWork, holdsWorkerSlot } from "@/lib/names";
import { syncPopulation } from "@/lib/create-citizen";
import { emitCityUpdate } from "@/lib/sse";
import { availableWalkers, type Walker } from "@/lib/walkers";

/**
 * Returns the building currently under construction, if any. Used to lock the
 * builders_guild crew in place while an upgrade is in progress.
 */
function buildingUnderConstruction() {
  return db.select().from(buildings).where(isNotNull(buildings.upgradeEndDate)).get() ?? (readLand(db.select().from(city).where(eq(city.id,1)).get()?.plotState).project ? {name:"Housing"} : null) ?? null;
}

function syncWorkers(buildingId: string) {
  if (buildingId === "palisade") return;
  const assigned = db.select().from(citizens).where(eq(citizens.buildingId, buildingId)).all().filter(isWorker);
  const count = assigned.filter(canWork).length;
  const notableCount = assigned.length - count;
  db.update(buildings).set({ workers: count, notableWorkers: notableCount }).where(eq(buildings.id, buildingId)).run();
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
    descriptionPl?: string | null;
    portrait?: string | null;
    walkingSprite?: Walker | null;
    draft?: boolean;
  };

  if (body.action === "set_status" && !await isDmAuthenticated()) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }
  const citizen = db.select().from(citizens).where(eq(citizens.id, citizenId)).get();
  if (!citizen) {
    return NextResponse.json({ error: "Citizen not found" }, { status: 404 });
  }

  // edit is allowed on deceased citizens; all other actions require the citizen to be alive
  if (body.action !== "edit" && citizen.status === "dead") {
    return NextResponse.json({ error: "Citizen is already deceased." }, { status: 400 });
  }

  const cityRow = db.select().from(city).where(eq(city.id, 1)).get()!;

  const name = (citizen.firstName + " " + citizen.lastName).trim();
  const female = citizen.gender === "female";
  const publish = !citizen.draft && !citizen.concealed;
  function saveChange(change: Partial<typeof citizens.$inferInsert>, en: string, pl: string) {
    db.transaction(tx => {
      tx.update(citizens).set(change).where(eq(citizens.id, citizenId)).run();
      if (!publish) return;
      tx.insert(townRecords).values({
        gameDate: cityRow.currentDate, realTs: new Date().toISOString(), type: "population",
        description: name + " " + en, descriptionPl: name + " " + pl,
      }).run();
    });
  }

  // ── assign ────────────────────────────────────────────────────
  if (body.action === "assign") {
    const { buildingId } = body;
    if (typeof buildingId !== "string" || !buildingId || buildingId === PALISADE_PROJECT) {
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

    if (isNotable && buildingId === "palisade") return NextResponse.json({ error: "Gate duty requires a regular guard." }, { status: 400 });
    if (!isNotable && !canWork(citizen)) {
      return NextResponse.json(
        { error: "This citizen cannot be assigned to work (injured or too young/old)." },
        { status: 400 }
      );
    }

    const building = buildingId === "palisade" ? gatePost(cityRow.palisadeLevel) : buildingId.startsWith("farm-") ? farmPosts(cityRow.plotState).find(f=>f.id===buildingId) : db.select().from(buildings).where(eq(buildings.id, buildingId)).get();
    if (!building || building.level === "ruined") {
      return NextResponse.json({ error: "Building not found or ruined." }, { status: 400 });
    }

    if (!isNotable) {
      const bp = workplaceBlueprint(buildingId);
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
        .all().filter(holdsWorkerSlot).length;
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
    const newStatus = body.status;
    if (newStatus !== "healthy" && newStatus !== "injured" && newStatus !== "exhausted") {
      return NextResponse.json({ error: "Unknown health status." }, { status: 400 });
    }
    if (citizen.status === "injured" && newStatus === "exhausted") {
      return NextResponse.json({ error: "Resolve the injury before marking this citizen exhausted." }, { status: 409 });
    }
    const oldBuildingId = citizen.buildingId;
    // Injured citizens can't work — unassign them
    const newBuildingId = newStatus === "injured" ? null : citizen.buildingId;
    if (newStatus === citizen.status) return NextResponse.json({ ok: true });
    const [en, pl] = {
      injured: ["was injured.", female ? "została ranna." : "został ranny."],
      exhausted: ["is exhausted.", female ? "jest wyczerpana." : "jest wyczerpany."],
      healthy: ["has recovered.", female ? "wróciła do zdrowia." : "wrócił do zdrowia."],
    }[newStatus];
    saveChange({ status: newStatus, buildingId: newBuildingId }, en, pl);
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
    const healChance = recoveryPercent(temple?.level, citizen) / 100;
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
    if (citizen.buildingId === "palisade") updates.buildingId = null;
    if (newRole === "citizen") {
      // Clear notable fields when demoting
      updates.npcRole = null;
      updates.description = null;
      updates.descriptionPl = null;
      updates.portrait = null;
      updates.walkingSprite = null;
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
    if (body.race !== undefined && body.race !== citizen.race) {
      const race = RACES.find(value => value === body.race);
      if (!race) return NextResponse.json({ error: "Unknown race. Select a race from the list." }, { status: 400 });
      updates.race = race;
    }
    if (body.gender && ["male","female"].includes(body.gender))  updates.gender = body.gender;
    if (typeof body.age === "number" && body.age >= 0 && body.age <= 500) updates.age = body.age;
    if (body.notes !== undefined)       updates.notes       = body.notes ?? null;
    if (body.npcRole !== undefined)     updates.npcRole     = body.npcRole?.trim() || null;
    if (body.descriptionPl !== undefined) updates.descriptionPl = body.descriptionPl?.trim() || null;
    if (body.description !== undefined) updates.description = body.description?.trim() || null;
    if (body.portrait !== undefined)    updates.portrait    = body.portrait?.trim() || null;
    if (body.walkingSprite !== undefined) {
      if (citizen.role !== "notable" || (body.walkingSprite !== null && !availableWalkers().includes(body.walkingSprite))) {
        return NextResponse.json({ error: "Select a valid walking sprite for a notable citizen." }, { status: 400 });
      }
      updates.walkingSprite = body.walkingSprite;
    }
    if (Object.keys(updates).length > 0) {
      try {
        db.update(citizens).set(updates).where(eq(citizens.id, citizenId)).run();
      } catch (error) {
        if (error instanceof Error && error.message.includes("UNIQUE constraint failed: citizens.walking_sprite")) {
          return NextResponse.json({ error: "This sprite is already assigned to another citizen." }, { status: 409 });
        }
        throw error;
      }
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
    db.update(citizens).set({ draft: newDraft, ...(newDraft && citizen.buildingId === "palisade" ? { buildingId: null } : {}) }).where(eq(citizens.id, citizenId)).run();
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
    if (!newAway && buildingId && holdsWorkerSlot({ ...citizen, away: 0 })) {
      const building = buildingId === "palisade" ? gatePost(cityRow.palisadeLevel) : buildingId.startsWith("farm-") ? farmPosts(cityRow.plotState).find(f=>f.id===buildingId) : db.select().from(buildings).where(eq(buildings.id, buildingId)).get();
      const capacity = building ? workplaceBlueprint(buildingId)?.[building.level as Level]?.workersMax ?? 0 : 0;
      const occupied = db.select().from(citizens).where(eq(citizens.buildingId, buildingId)).all().filter(holdsWorkerSlot).length;
      if (occupied >= capacity) buildingId = null;
    }
    saveChange({ away: newAway, buildingId },
      newAway ? "left Leilon." : "returned to Leilon.",
      newAway ? (female ? "opuściła Leilon." : "opuścił Leilon.")
              : (female ? "wróciła do Leilon." : "wrócił do Leilon."));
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
