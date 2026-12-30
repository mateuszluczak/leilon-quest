import { readLand } from "@/lib/plots";
import { availableWalkers } from "@/lib/walkers";
import { workplaces } from "@/lib/gates";
import { roster } from "@/lib/roster";
import { foodBudget, wageFactor } from "@/lib/traits";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { buildings, citizens, city, citizenParents, citizenSiblings } from "@/lib/schema";
import { relativesFor } from "@/lib/relationships";
import { canWork, holdsWorkerSlot, citizenTypeLabel } from "@/lib/names";
import { isDmAuthenticated, isPlayerAuthenticated } from "@/lib/auth";
import { workplaceBlueprint, type Level } from "@/lib/game-data";
import { CITY_LOCKED_MESSAGE } from "@/lib/lock";
import { emitCityUpdate } from "@/lib/sse";
import type { CitizenAssignmentOptions, CitizenWithDetails } from "@/lib/types";

export async function GET() {
  const isDm = await isDmAuthenticated();
  const rawCitizens = db.select().from(citizens).all();
  const allCitizens = isDm ? rawCitizens : rawCitizens.filter((c) => c.draft !== 1);
  const cityRow = db.select().from(city).where(eq(city.id, 1)).get();
  const allBuildings = workplaces(db.select().from(buildings).all(), cityRow?.palisadeLevel ?? 0,cityRow?.plotState);

  const buildingMap = new Map(allBuildings.map((b) => [b.id, b.name]));
  const parentage = db.select().from(citizenParents).all();
  const siblings = db.select().from(citizenSiblings).all();

  const hidden = JSON.parse(cityRow?.hiddenBuildings ?? "[]") as string[];
  const active = allBuildings.filter(b => !hidden.includes(b.id) && b.level !== "ruined" && !b.upgradeEndDate);
  const portions = foodBudget(roster(db, rawCitizens), active).portions;
  const wages = new Map(active.map(b => [b.id, b.wagePerWorker ?? workplaceBlueprint(b.id)?.[b.level as Level]?.wagePerWorker ?? 0]));
  const enriched: CitizenWithDetails[] = allCitizens.map((c) => ({
    ...c,
    walkingSprite: isDm ? c.walkingSprite : null,
    traits: isDm ? c.traits : c.concealed ? [] : c.traits.filter(t => t.revealed),
    unknownTraits: c.concealed && !isDm ? [] : c.traits.flatMap((t, slot) => t.revealed ? [] : [{ slot, days: t.days }]),
    practiceCredits: {},
    racialOverride: !isDm && c.concealed ? null : c.racialOverride,
    dailyFood: !isDm && c.concealed ? 0 : portions.get(c.id) ?? 0,
    dailyWage: canWork(c) && (!c.concealed || isDm) ? Math.round((wages.get(c.buildingId ?? "") ?? 0) * wageFactor(c) * 10000) / 10000 : 0,
    buildingName: c.buildingId ? (buildingMap.get(c.buildingId) ?? null) : null,
    spouseName: relativesFor(c.id, allCitizens, parentage, isDm, siblings).find((relative) => relative.relationship === "spouse")?.name ?? null,
    relatives: relativesFor(c.id, allCitizens, parentage, isDm, siblings),
  }));

  const living = enriched.filter((c) => c.status !== "dead");
  const healthy = living.filter((c) => c.status === "healthy").length;
  const injured = living.filter((c) => c.status === "injured").length;
  const deceased = enriched.filter((c) => c.status === "dead").length;
  const away = living.filter((c) => c.away === 1).length;
  const working = living.filter((c) => c.buildingId && canWork(c)).length;
  const workable = living.filter((c) => canWork(c)).length;
  const free = workable - working;

  const stats = {
    total:    living.length,
    healthy,
    exhausted: living.filter(c => c.status === "exhausted").length,
    injured,
    deceased,
    away,
    working,
    free,
    elders:   living.filter((c) => citizenTypeLabel(c) === "Elder").length,
    children: living.filter((c) => citizenTypeLabel(c) === "Child").length,
    notables: living.filter((c) => c.role === "notable").length,
  };

  const concealed = JSON.parse(cityRow?.concealedBuildings ?? "[]") as string[];
  const assignment: CitizenAssignmentOptions = {
    locked: cityRow?.locked === 1,
    constructionName: allBuildings.find((b) => b.upgradeEndDate)?.name ?? (readLand(cityRow?.plotState).project ? "Housing" : null),
    locations: allBuildings
      .filter((b) => !hidden.includes(b.id) && !concealed.includes(b.id) && b.level !== "ruined")
      .flatMap((b) => {
        const capacity = workplaceBlueprint(b.id)?.[b.level as Level]?.workersMax ?? 0;
        if (!capacity) return [];
        return [{
          id: b.id, name: b.name, capacity,
          workers: rawCitizens.filter((c) => c.buildingId === b.id && holdsWorkerSlot(c)).length,
          lacksMaterials: b.id === "barge_yard" && !cityRow?.materials,
          unavailableReason: b.upgradeEndDate ? "Under construction" : null,
        }];
      })
      .sort((a, b) => a.name.localeCompare(b.name)),
  };

  return NextResponse.json({ citizens: enriched, walkingSprites: isDm ? availableWalkers() : undefined, stats, assignment, professionsEnabled: cityRow?.professionsEnabled === 1, isDm });
}

/** Player access is limited to moving regular workers, never editing NPCs. */
export async function PATCH(req: NextRequest) {
  if (!await isPlayerAuthenticated()) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }
  const isDm = await isDmAuthenticated();
  let body: { citizenId?: unknown; buildingId?: unknown };
  try {
    body = await req.json();
    if (!body || typeof body !== "object") throw new Error("Invalid body");
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const { citizenId, buildingId } = body;
  if (typeof citizenId !== "number" || !Number.isSafeInteger(citizenId) || citizenId <= 0 ||
      (buildingId !== null && (typeof buildingId !== "string" || !buildingId))) {
    return NextResponse.json({ error: "A citizenId and buildingId (or null) are required." }, { status: 400 });
  }

  // Validate and transfer in one transaction so simultaneous players cannot overfill a building.
  const result = db.transaction((tx) => {
    const reject = (error: string, status = 400) => ({ error, status });
    const cityRow = tx.select().from(city).where(eq(city.id, 1)).get();
    if (!cityRow) return reject("City not initialised", 409);
    if (cityRow.locked === 1) return reject(CITY_LOCKED_MESSAGE, 423);
    const citizen = tx.select().from(citizens).where(eq(citizens.id, citizenId)).get();
    if (!citizen || (!isDm && citizen.draft === 1)) return reject("Citizen not found", 404);
    if (!canWork(citizen)) return reject("Only present, uninjured citizens of working age can be assigned.");
    if (citizen.buildingId === buildingId) return null;

    const allBuildings = workplaces(tx.select().from(buildings).all(), cityRow.palisadeLevel, cityRow.plotState);
    const construction = allBuildings.find((b) => b.upgradeEndDate) ?? (readLand(cityRow?.plotState).project ? {name:"Housing"} : null);
    if (citizen.buildingId === "builders_guild" && construction) {
      return reject(`Builders are locked while ${construction.name} is under construction.`, 409);
    }
    if (buildingId !== null) {
      const hidden = JSON.parse(cityRow.hiddenBuildings) as string[];
      const concealed = JSON.parse(cityRow.concealedBuildings) as string[];
      const target = allBuildings.find((b) => b.id === buildingId);
      if (!target || hidden.includes(buildingId) || concealed.includes(buildingId)) return reject("Location unavailable.");
      if (target.level === "ruined" || target.upgradeEndDate) return reject("This location is ruined or under construction.");
      const capacity = workplaceBlueprint(buildingId)?.[target.level as Level]?.workersMax ?? 0;
      const workers = tx.select().from(citizens).all().filter((c) => c.buildingId === buildingId && holdsWorkerSlot(c)).length;
      if (!capacity || workers >= capacity) return reject(`${target.name} has no free worker slots.`, 409);
    }

    tx.update(citizens).set({ buildingId }).where(eq(citizens.id, citizenId)).run();
    const allCitizens = tx.select().from(citizens).all();
    for (const id of new Set([citizen.buildingId, buildingId])) {
      if (!id || id === "palisade") continue;
      const workers = allCitizens.filter((c) => c.buildingId === id && canWork(c)).length;
      tx.update(buildings).set({ workers }).where(eq(buildings.id, id)).run();
    }
    return null;
  });
  if (result) return NextResponse.json({ error: result.error }, { status: result.status });
  emitCityUpdate();
  return NextResponse.json({ ok: true });
}
