import { NextRequest, NextResponse } from "next/server";
import { eq, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { citizens, citizenParents, citizenSiblings, city, townRecords } from "@/lib/schema";
import { isDmAuthenticated } from "@/lib/auth";
import { emitCityUpdate } from "@/lib/sse";
import { familyState, familyRevision, hasAncestryCycle, relativesFor } from "@/lib/relationships";
import type { FamilyState } from "@/lib/types";

type Params = { params: Promise<{ id: string }> };
const validId = (id: unknown): id is number => typeof id === "number" && Number.isSafeInteger(id) && id > 0;
type FamilyUpdate = Omit<FamilyState, "siblingIds"> & { siblingIds?: number[] };
function validFamily(value: unknown): value is FamilyUpdate {
  if (!value || typeof value !== "object") return false;
  const state = value as FamilyUpdate;
  return (state.spouseId === null || validId(state.spouseId)) &&
    [state.parentIds, state.childIds, ...(state.siblingIds === undefined ? [] : [state.siblingIds])].every((ids) => Array.isArray(ids) && ids.length <= 1000 && ids.every(validId) && new Set(ids).size === ids.length);
}

export async function GET(_req: NextRequest, { params }: Params) {
  if (!await isDmAuthenticated()) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const id = Number((await params).id);
  if (!validId(id)) return NextResponse.json({ error: "Invalid citizen id" }, { status: 400 });
  const allCitizens = db.select().from(citizens).all();
  if (!allCitizens.some((c) => c.id === id)) return NextResponse.json({ error: "Citizen not found" }, { status: 404 });
  const parentage = db.select().from(citizenParents).all();
  const siblings = db.select().from(citizenSiblings).all();
  return NextResponse.json({ family: familyState(id, allCitizens, parentage, siblings), revision: familyRevision(id, allCitizens, parentage, siblings),
    inferredSiblings: relativesFor(id, allCitizens, parentage, true).filter((r) => r.relationship === "sibling").map((r) => ({ id: r.id, name: r.name })),
    candidates: allCitizens.filter((c) => c.id !== id).map((c) => ({ id: c.id, name: `${c.firstName} ${c.lastName}`, age: c.age, race: c.race, deceased: c.status === "dead", draft: c.draft === 1, spouseId: c.spouseId })).sort((a, b) => a.name.localeCompare(b.name)),
  });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  if (!await isDmAuthenticated()) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const id = Number((await params).id);
  if (!validId(id)) return NextResponse.json({ error: "Invalid citizen id" }, { status: 400 });
  let body: { family?: unknown; revision?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  if (!body || !validFamily(body.family) || typeof body.revision !== "string") return NextResponse.json({ error: "Spouse, parent, child and sibling lists with the current revision are required." }, { status: 400 });
  const family: FamilyState = { ...body.family, siblingIds: body.family.siblingIds ?? [] };
  const result = db.transaction((tx) => {
    const allCitizens = tx.select().from(citizens).all();
    const citizen = allCitizens.find((c) => c.id === id);
    if (!citizen) return { error: "Citizen not found", status: 404 };
    const parentage = tx.select().from(citizenParents).all();
    const siblings = tx.select().from(citizenSiblings).all();
    if (body.revision !== familyRevision(id, allCitizens, parentage, siblings)) return { error: "Relationships changed while editing. Reload current values and try again.", status: 409 };
    const relatives = [family.spouseId, ...family.parentIds, ...family.childIds, ...family.siblingIds].filter((value): value is number => value !== null);
    if (relatives.includes(id)) return { error: "A citizen cannot be their own spouse, parent, child or sibling.", status: 400 };
    if (relatives.some((relativeId) => !allCitizens.some((c) => c.id === relativeId))) return { error: "One of the selected citizens no longer exists.", status: 400 };
    const spouse = allCitizens.find((c) => c.id === family.spouseId);
    if (spouse?.spouseId && spouse.spouseId !== id) return { error: `${spouse.firstName} ${spouse.lastName} is already married. Remove that marriage first.`, status: 409 };
    const edges = [
      ...parentage.filter((r) => r.parentId !== id && r.childId !== id),
      ...family.parentIds.map((parentId) => ({ parentId, childId: id })),
      ...family.childIds.map((childId) => ({ parentId: id, childId })),
    ];
    if (hasAncestryCycle(edges)) return { error: "These relationships would make a citizen their own ancestor.", status: 400 };
    const previous = familyState(id, allCitizens, parentage, siblings);
    tx.update(citizens).set({ spouseId: null }).where(eq(citizens.spouseId, id)).run();
    tx.update(citizens).set({ spouseId: family.spouseId }).where(eq(citizens.id, id)).run();
    if (family.spouseId) tx.update(citizens).set({ spouseId: id }).where(eq(citizens.id, family.spouseId)).run();
    tx.delete(citizenParents).where(or(eq(citizenParents.parentId, id), eq(citizenParents.childId, id))).run();
    const replacements = edges.filter((r) => r.parentId === id || r.childId === id);
    if (replacements.length) tx.insert(citizenParents).values(replacements).run();
    tx.delete(citizenSiblings).where(or(eq(citizenSiblings.firstId, id), eq(citizenSiblings.secondId, id))).run();
    if (family.siblingIds.length) tx.insert(citizenSiblings).values(family.siblingIds.map((siblingId) => ({ firstId: Math.min(id, siblingId), secondId: Math.max(id, siblingId) }))).run();
    const normalize = (state: FamilyState) => JSON.stringify({ spouseId: state.spouseId, parentIds: [...state.parentIds].sort((a,b) => a-b), childIds: [...state.childIds].sort((a,b) => a-b), siblingIds: [...state.siblingIds].sort((a,b) => a-b) });
    if (normalize(previous) !== normalize(family)) {
      const name = (citizenId: number | null) => { const relative = allCitizens.find((c) => c.id === citizenId); return citizenId === null ? "none" : relative ? `${relative.firstName} ${relative.lastName}` : `Unknown citizen #${citizenId}`; };
      tx.insert(townRecords).values({ gameDate: tx.select().from(city).where(eq(city.id, 1)).get()!.currentDate, realTs: new Date().toISOString(), type: "relationships",
        description: `DM updated family for ${citizen.firstName} ${citizen.lastName}. Spouse: ${name(previous.spouseId)} → ${name(family.spouseId)}; parents: ${family.parentIds.map(name).join(", ") || "none"}; children: ${family.childIds.map(name).join(", ") || "none"}; siblings: ${previous.siblingIds.map(name).join(", ") || "none"} → ${family.siblingIds.map(name).join(", ") || "none"}.`,
      }).run();
    }
    return null;
  });
  if (result) return NextResponse.json({ error: result.error }, { status: result.status });
  emitCityUpdate();
  return NextResponse.json({ ok: true });
}
