import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildings, citizens } from "@/lib/schema";
import { canWork, citizenTypeLabel } from "@/lib/names";
import { isDmAuthenticated } from "@/lib/auth";
import type { CitizenWithDetails } from "@/lib/types";

export async function GET() {
  const isDm = await isDmAuthenticated();
  const rawCitizens = db.select().from(citizens).all();
  const allCitizens = isDm ? rawCitizens : rawCitizens.filter((c) => c.draft !== 1);
  const allBuildings = db.select().from(buildings).all();

  const buildingMap = new Map(allBuildings.map((b) => [b.id, b.name]));
  const citizenMap = new Map(allCitizens.map((c) => [c.id, `${c.firstName} ${c.lastName}`]));

  const enriched: CitizenWithDetails[] = allCitizens.map((c) => ({
    ...c,
    buildingName: c.buildingId ? (buildingMap.get(c.buildingId) ?? null) : null,
    spouseName: c.spouseId ? (citizenMap.get(c.spouseId) ?? null) : null,
  }));

  const living = enriched.filter((c) => c.status !== "dead");
  const healthy = living.filter((c) => c.status === "healthy").length;
  const injured = living.filter((c) => c.status === "injured").length;
  const deceased = enriched.filter((c) => c.status === "dead").length;
  const away = living.filter((c) => c.away === 1).length;
  const working = living.filter((c) => c.buildingId && c.status === "healthy" && c.role === "citizen" && !c.away).length;
  const workable = living.filter((c) => canWork(c)).length;
  const free = workable - working;

  const stats = {
    total:    living.length,
    healthy,
    injured,
    deceased,
    away,
    working,
    free,
    elders:   living.filter((c) => citizenTypeLabel(c) === "Elder").length,
    children: living.filter((c) => citizenTypeLabel(c) === "Child").length,
    notables: living.filter((c) => c.role === "notable").length,
  };

  return NextResponse.json({ citizens: enriched, stats });
}
