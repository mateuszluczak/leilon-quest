import { db } from "@/lib/db";
import { citizenParents, citizens, citizenSiblings, type Citizen } from "./schema";
import { relativesFor } from "./relationships";
import { hasTrait, type Resident } from "./traits";

export function roster(conn: Pick<typeof db, "select"> = db, rows: Citizen[] = conn.select().from(citizens).all()): Resident[] {
  const needsFamily = (c: Citizen) => hasTrait(c, "family") || hasTrait(c, "provider");
  if (!rows.some(needsFamily)) return rows;
  const parents = conn.select().from(citizenParents).all();
  const siblings = conn.select().from(citizenSiblings).all();
  const published = rows.filter(c => !c.draft);
  return rows.map(c => needsFamily(c) ? {
    ...c, familyIds: relativesFor(c.id, published, parents, true, siblings).map(r => r.id),
  } : c);
}
