import { readLand, plotProjects, setProjects, buildingCrew, constructionCapacity, checkConstruction } from "@/lib/plots";
import { gatePost, PALISADE_PROJECT } from "@/lib/gates";
import { guildDowngradeBlocked, guildRequirement, levels, tierOf } from "@/lib/guild";
import { roster } from "@/lib/roster";
import { withWorkforce } from "@/lib/trades";
import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { buildings, citizens, city, quests, townRecords } from "@/lib/schema";
import { canWork, holdsWorkerSlot } from "@/lib/names";
import {
  BUILDING_BLUEPRINTS,
  nextBuildingLevel,
  PREV_LEVEL,
  LEVEL_LABEL,
  palisadeUpgrade,
  completedUpgrade,
  type Level,
} from "@/lib/game-data";
import { addDays, formatHarptosDate } from "@/lib/harptos";
import { emitCityUpdate } from "@/lib/sse";

export async function PATCH(req: NextRequest) {
  const body = (await req.json()) as {
    buildingId: string;
    expectedLevel?: Level;
    expectedDue?: string;
    payment?: "pay" | "skip" | "paid";
    expectedCost?: { gold: number; materials: number };
    action: "instant_upgrade" | "upgrade" | "downgrade" | "reposition" | "set_workers" | "cancel_upgrade" | "edit_description" | "edit_resources" | "link_quest";
    mapX?: number;
    mapY?: number;
    spriteSize?: number;
    spriteHeight?: number;
    workers?: number;
    description?: string;
    goldPerDay?: number;
    matsPerDay?: number;
    foodPerDay?: number;
    wagePerWorker?: number;
    foodPerWorker?: number;
    matsPerWorker?: number;
    questId?: number | null;
  };
  const { buildingId, action } = body;
  if(buildingId==="settlers_camp" && ["upgrade","instant_upgrade","downgrade"].includes(action)){
    return NextResponse.json({error:"The camp adjusts automatically to the number of settlers."},{status:409});
  }

  if (action === "cancel_upgrade" && buildingId?.startsWith("plot-")) {
    const cancelled = db.transaction(tx => {
      const row = tx.select().from(city).where(eq(city.id, 1)).get()!;
      const land = readLand(row.plotState);
      const jobs = plotProjects(land);
      const project = jobs.find(p=>buildingId==="plot-"+p.id && body.expectedDue===p.due);
      if (!project) return false;
      const {id} = project;
      setProjects(land,jobs.filter(p=>p!==project));
      tx.update(city).set({plotState: JSON.stringify(land)}).where(eq(city.id, 1)).run();
      tx.insert(townRecords).values({
        type: "upgrade", gameDate: row.currentDate, realTs: new Date().toISOString(),
        description: `Plot ${id} construction cancelled. Resources lost.`,
      }).run();
      return true;
    }, {behavior:"immediate"});
    if (!cancelled) return NextResponse.json({error:"Project changed."}, {status:409});
    emitCityUpdate();
    return NextResponse.json({ok:true});
  }
  if(action==="downgrade" && buildingId==="builders_guild") {
    const row=db.select().from(city).where(eq(city.id,1)).get()!;
    const land=readLand(row.plotState);
    if(land.project)return NextResponse.json({error:"Plot "+land.project.id+" is under construction."},{status:409});
    if(action==="downgrade" && Object.values(land.levels).some(level=>level>=tierOf(db.select().from(buildings).where(eq(buildings.id,"builders_guild")).get()?.level)))
      return NextResponse.json({error:"Another building requires a higher guild level."},{status:409});
  }
  if (buildingId === PALISADE_PROJECT) return NextResponse.json({ error: "Use the Palisade controls." }, { status: 400 });
  if (action === "instant_upgrade") {
    const result = db.transaction((tx) => {
      const currentCity = tx.select().from(city).where(eq(city.id, 1)).get()!;
      const wall = buildingId === "palisade";
      const building = wall ? null : tx.select().from(buildings).where(eq(buildings.id, buildingId)).get();
      if (!wall && (!building || !BUILDING_BLUEPRINTS[buildingId])) {
        return NextResponse.json({ error: "Building not found" }, { status: 404 });
      }
      const level = wall ? levels[currentCity.palisadeLevel] : building!.level as Level;
      if (body.expectedLevel !== level) {
        return NextResponse.json({ error: "Building level changed. Refresh and try again." }, { status: 409 });
      }
      const next = nextBuildingLevel(buildingId, level);
      if (!next) return NextResponse.json({ error: "Already at maximum level." }, { status: 400 });

      const started = wall
        ? tx.select().from(buildings).where(eq(buildings.id, PALISADE_PROJECT)).get()?.upgradeEndDate
        : building?.upgradeEndDate;
      if (started ? body.payment !== "paid" : body.payment !== "pay" && body.payment !== "skip") {
        return NextResponse.json({ error: "Check construction status and confirm payment again." }, { status: 409 });
      }
      let paymentNote = "";
      if (body.payment === "pay") {
        const cost = wall ? palisadeUpgrade(currentCity.palisadeLevel)!.cost
          : BUILDING_BLUEPRINTS[buildingId][level].upgradeCost!;
        if (body.expectedCost?.gold !== cost.gold || body.expectedCost.materials !== cost.materials) {
          return NextResponse.json({ error: "Upgrade cost changed. Refresh and try again." }, { status: 409 });
        }
        if (currentCity.gold < cost.gold || currentCity.materials < cost.materials) {
          return NextResponse.json({ error: "Insufficient gold or materials." }, { status: 400 });
        }
        tx.update(city).set({
          gold: currentCity.gold - cost.gold, materials: currentCity.materials - cost.materials,
        }).where(eq(city.id, 1)).run();
        paymentNote = ` Cost: ${cost.gold} gold, ${cost.materials} materials.`;
      }

      // The GM can finish this site without disturbing another active project.
      if (wall) {
        tx.update(city).set({ palisadeLevel: tierOf(next) }).where(eq(city.id, 1)).run();
        tx.delete(buildings).where(eq(buildings.id, PALISADE_PROJECT)).run();
      } else {
        tx.update(buildings).set(completedUpgrade(buildingId, next)).where(eq(buildings.id, buildingId)).run();
      }
      tx.insert(townRecords).values({
        gameDate: currentCity.currentDate, realTs: new Date().toISOString(), type: "upgrade",
        description: `${building?.name ?? "Palisade"} construction complete — now ${LEVEL_LABEL[next]}.${paymentNote}`,
      }).run();
      return NextResponse.json({ ok: true });
    });
    if (result.ok) emitCityUpdate();
    return result;
  }
  if (action === "set_workers") {
    const blueprint = BUILDING_BLUEPRINTS[buildingId];
    if (!blueprint) {
      return NextResponse.json({ error: "Unknown building" }, { status: 400 });
    }
    const building = buildingId === "palisade"
      ? gatePost(db.select().from(city).where(eq(city.id, 1)).get()?.palisadeLevel ?? 0)
      : db.select().from(buildings).where(eq(buildings.id, buildingId)).get();
    if (!building) {
      return NextResponse.json({ error: "Building not found" }, { status: 404 });
    }
    const stats = blueprint[building.level as Level];


    // Current workers assigned to this building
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
          { error: `Builders are locked while ${construction.name} is under construction. Cancel the upgrade or wait for completion.` },
          { status: 409 }
        );
      }
    }

    if (target < assigned.length) {
      // Unassign excess citizens (remove their building assignment)
      const toUnassign = assigned.slice(target);
      for (const c of toUnassign) {
        db.update(citizens).set({ buildingId: null }).where(eq(citizens.id, c.id)).run();
      }
    } else if (target > assigned.length) {
      // Auto-assign free workable citizens to fill the gap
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

    // Sync buildings.workers to actual citizen count
    const actual = db.select().from(citizens)
      .where(eq(citizens.buildingId, buildingId))
      .all().filter(canWork).length;
    if (buildingId !== "palisade") db.update(buildings).set({ workers: actual }).where(eq(buildings.id, buildingId)).run();

    emitCityUpdate();
    return NextResponse.json({ ok: true, workers: actual });
  }

  if (action === "link_quest") {
    const questId = body.questId ?? null;
    db.update(buildings)
      .set({ upgradeQuestId: questId })
      .where(eq(buildings.id, buildingId))
      .run();
    emitCityUpdate();
    return NextResponse.json({ ok: true });
  }

  if (action === "edit_resources") {
    db.update(buildings)
      .set({
        ...(body.goldPerDay !== undefined ? { goldPerDay: body.goldPerDay } : {}),
        ...(body.matsPerDay !== undefined ? { matsPerDay: body.matsPerDay } : {}),
        ...(body.foodPerDay !== undefined ? { foodPerDay: body.foodPerDay } : {}),
        ...(body.wagePerWorker !== undefined ? { wagePerWorker: body.wagePerWorker } : {}),
        ...(body.foodPerWorker !== undefined ? { foodPerWorker: body.foodPerWorker } : {}),
        ...(body.matsPerWorker !== undefined ? { matsPerWorker: body.matsPerWorker } : {}),
      })
      .where(eq(buildings.id, buildingId))
      .run();
    emitCityUpdate();
    return NextResponse.json({ ok: true });
  }

  if (action === "edit_description") {
    db.update(buildings)
      .set({ description: body.description ?? "" })
      .where(eq(buildings.id, buildingId))
      .run();
    emitCityUpdate();
    return NextResponse.json({ ok: true });
  }

  if (action === "reposition") {
    const { mapX, mapY, spriteSize, spriteHeight } = body;
    if (buildingId === "palisade") {
      db.update(city)
        .set({
          ...(mapX !== undefined ? { palisadeMapX: Math.max(0, Math.round(mapX)) } : {}),
          ...(mapY !== undefined ? { palisadeMapY: Math.max(0, Math.round(mapY)) } : {}),
        })
        .where(eq(city.id, 1))
        .run();
      emitCityUpdate();
      return NextResponse.json({ ok: true });
    }
    db.update(buildings)
      .set({
        ...(mapX        !== undefined ? { mapX:        Math.max(0, Math.round(mapX)) } : {}),
        ...(mapY        !== undefined ? { mapY:        Math.max(0, Math.round(mapY)) } : {}),
        ...(spriteSize  !== undefined ? { spriteSize:  Math.max(1, Math.round(spriteSize)) } : {}),
        ...(spriteHeight !== undefined ? { spriteHeight: Math.max(0, Math.round(spriteHeight)) } : {}),
      })
      .where(eq(buildings.id, buildingId))
      .run();
    emitCityUpdate();
    return NextResponse.json({ ok: true });
  }

  if (buildingId === "palisade") {
    if (action !== "upgrade" && action !== "downgrade" && action !== "cancel_upgrade") return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    return db.transaction(() => handlePalisade(action));
  }

  const blueprint = BUILDING_BLUEPRINTS[buildingId];
  if (!blueprint) {
    return NextResponse.json({ error: "Unknown building" }, { status: 400 });
  }

  const building = db
    .select()
    .from(buildings)
    .where(eq(buildings.id, buildingId))
    .get();
  if (!building) {
    return NextResponse.json({ error: "Building not found" }, { status: 404 });
  }

  const cityRow = db.select().from(city).where(eq(city.id, 1)).get()!;
  const currentLevel = building.level as Level;

  if (action === "cancel_upgrade") {
    if (!building.upgradeEndDate) {
      return NextResponse.json({ error: "No active construction to cancel." }, { status: 400 });
    }
    // Level/production didn't advance at start, so cancel just clears the markers.
    db.update(buildings)
      .set({
        upgradeEndDate: null,
        upgradePrevLevel: null,
        upgradeBuildersCount: null,
      })
      .where(eq(buildings.id, buildingId))
      .run();
    db.insert(townRecords)
      .values({
        gameDate: cityRow.currentDate,
        realTs: new Date().toISOString(),
        type: "upgrade",
        description: `${building.name} construction cancelled. Resources lost.`,
      })
      .run();
    emitCityUpdate();
    return NextResponse.json({ ok: true });
  }

  if (action === "upgrade") {
    const nextLevel = nextBuildingLevel(buildingId, currentLevel);
    if (!nextLevel) {
      return NextResponse.json(
        { error: "Building is already at maximum level" },
        { status: 400 }
      );
    }

    const buildersGuild = buildingId !== "builders_guild"
      ? db.select().from(buildings).where(eq(buildings.id, "builders_guild")).get()
      : null;
    const requirement = guildRequirement(buildingId, tierOf(nextLevel), tierOf(buildersGuild?.level));
    if (requirement) return NextResponse.json({ error: requirement }, { status: 409 });

    if (building.upgradeEndDate) return NextResponse.json({error:"Already under construction."},{status:400});
    const crew = buildingCrew(buildingId,tierOf(nextLevel));
    const reason = constructionError(cityRow,crew,buildingId!=="residential");
    if (reason) return NextResponse.json({error:reason},{status:409});

    if (building.upgradeQuestId) {
      const quest = db.select().from(quests).where(eq(quests.id, building.upgradeQuestId)).get();
      if (quest && quest.status !== "completed") {
        return NextResponse.json(
          { error: `Upgrade blocked. Complete the quest "${quest.title}" first.` },
          { status: 403 }
        );
      }
    }

    const baseCost = blueprint[currentLevel].upgradeCost!;
    const baseDays = blueprint[currentLevel].upgradeDays;

    const cost = baseCost;
    const daysNeeded = baseDays;

    if (cityRow.gold < cost.gold || cityRow.materials < cost.materials) {
      return NextResponse.json(
        {
          error: `Insufficient resources. Need ${cost.gold} gold and ${cost.materials} materials. Have ${cityRow.gold} gold and ${cityRow.materials} materials.`,
        },
        { status: 400 }
      );
    }

    const endDate = addDays(cityRow.currentDate, daysNeeded);

    // Deduct resources immediately
    db.update(city)
      .set({
        gold: cityRow.gold - cost.gold,
        materials: cityRow.materials - cost.materials,
      })
      .where(eq(city.id, 1))
      .run();

    // Start construction: building stays at its current level/production until the
    // upgrade completes (handled in /api/admin/time). upgradePrevLevel is kept for
    // bookkeeping and to make cancel logic explicit.
    db.update(buildings)
      .set({
        upgradePrevLevel: currentLevel,
        upgradeEndDate: endDate,
        upgradeBuildersCount: crew,
      })
      .where(eq(buildings.id, buildingId))
      .run();

    const levelLabel = LEVEL_LABEL[nextLevel] ?? nextLevel;
    db.insert(townRecords)
      .values({
        gameDate: cityRow.currentDate,
        realTs: new Date().toISOString(),
        type: "upgrade",
        description: `${building.name} construction begun toward ${levelLabel}. Cost: ${cost.gold} gold, ${cost.materials} materials. Due: ${formatHarptosDate(endDate)}.`,
      })
      .run();
  } else {
    if (action !== "downgrade") return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    const prevLevel = PREV_LEVEL[currentLevel];
    if (!prevLevel) {
      return NextResponse.json(
        { error: "Building is already ruined" },
        { status: 400 }
      );
    }

    if (building.upgradeEndDate) {
      return NextResponse.json({ error: "Cancel construction before downgrading." }, { status: 409 });
    }
    if (buildingId === "builders_guild" && guildDowngradeBlocked(prevLevel, db.select().from(buildings).all(), cityRow.palisadeLevel)) {
      return NextResponse.json({ error: "Another building requires a higher guild level." }, { status: 409 });
    }

    const newStats = blueprint[prevLevel];
    db.transaction((tx) => {
      const posted = tx.select().from(citizens)
        .where(eq(citizens.buildingId, buildingId))
        .orderBy(citizens.id).all().filter(holdsWorkerSlot);
      for (const worker of posted.slice(newStats.workersMax)) {
        tx.update(citizens).set({ buildingId: null }).where(eq(citizens.id, worker.id)).run();
      }

      tx.update(buildings)
        .set({
          level: prevLevel,
          workers: posted.slice(0, newStats.workersMax).filter(canWork).length,
          goldPerDay: newStats.goldPerDay,
          matsPerDay: newStats.matsPerDay,
          foodPerDay: newStats.foodPerDay,
        })
        .where(eq(buildings.id, buildingId))
        .run();

      tx.insert(townRecords)
        .values({
          gameDate: cityRow.currentDate,
          realTs: new Date().toISOString(),
          type: "upgrade",
          description: `${building.name} downgraded to ${prevLevel.replace(/_/g, " ")}.`,
        })
        .run();
    });
  }

  emitCityUpdate();
  return NextResponse.json({ ok: true });
}

function constructionError(row: typeof city.$inferSelect, required: number, strategic: boolean) {
  const sites = withWorkforce(db.select().from(buildings).all(), roster(), row.professionsEnabled===1, row.currentDate);
  const reason = checkConstruction(constructionCapacity(row,sites,readLand(row.plotState)),required,strategic);
  if (reason==="busy") return "Construction limit reached.";
  if (reason==="strategic") return "Strategic construction limit reached.";
  if (reason==="crew") return "Not enough available builders.";
}

function handlePalisade(action: "upgrade" | "downgrade" | "cancel_upgrade") {
  const cityRow = db.select().from(city).where(eq(city.id, 1)).get()!;
  const active = db.select().from(buildings).where(eq(buildings.id,PALISADE_PROJECT)).get();
  const reject = (error: string, status = 400) => NextResponse.json({ error }, { status });
  const record = (description: string) => db.insert(townRecords).values({
    gameDate: cityRow.currentDate, realTs: new Date().toISOString(), type: "upgrade", description,
  }).run();

  if (action === "cancel_upgrade") {
    if (active?.id !== PALISADE_PROJECT) return reject("No Palisade construction to cancel.");
    db.delete(buildings).where(eq(buildings.id, PALISADE_PROJECT)).run();
    record("Palisade construction cancelled. Resources lost.");
  } else if (action === "upgrade") {
    const guild = db.select().from(buildings).where(eq(buildings.id, "builders_guild")).get();
    if (cityRow.palisadeLevel >= 3) return reject("Palisade is already at maximum level");
    const requirement = guildRequirement("palisade", cityRow.palisadeLevel + 1, tierOf(guild?.level));
    if (requirement) return reject(requirement, 409);
    if (active) return reject(`${active.name} is already under construction. Wait for it to complete.`);
    const crew = buildingCrew("palisade",cityRow.palisadeLevel+1);
    const reason = constructionError(cityRow,crew,true);
    if(reason) return reject(reason,409);
    const step = palisadeUpgrade(cityRow.palisadeLevel)!;
    const { gold, materials } = step.cost;
    if (cityRow.gold < gold || cityRow.materials < materials) {
      return reject(`Insufficient resources. Need ${gold} gold and ${materials} materials.`);
    }
    const due = addDays(cityRow.currentDate, step.days);
    const level = levels[cityRow.palisadeLevel];
    db.update(city).set({ gold: cityRow.gold - gold, materials: cityRow.materials - materials }).where(eq(city.id, 1)).run();
    db.insert(buildings).values({
      id: PALISADE_PROJECT, name: "Palisade", level, upgradePrevLevel: level,
      upgradeEndDate: due, upgradeBuildersCount: crew,
    }).run();
    record(`Palisade construction begun toward ${step.name}. Cost: ${gold} gold, ${materials} materials. Due: ${formatHarptosDate(due)}.`);
  } else {
    if (active?.id === PALISADE_PROJECT) return reject("Cancel construction before downgrading.", 409);
    const prevLevel = cityRow.palisadeLevel - 1;
    if (prevLevel < 0) {
      return NextResponse.json(
        { error: "Palisade is already ruined" },
        { status: 400 }
      );
    }

    if (prevLevel < 2) db.update(citizens).set({ buildingId: null }).where(eq(citizens.buildingId, "palisade")).run();
    db.update(city)
      .set({ palisadeLevel: prevLevel })
      .where(eq(city.id, 1))
      .run();

    record(`Palisade downgraded to Level ${prevLevel}.`);
  }

  emitCityUpdate();
  return NextResponse.json({ ok: true });
}
