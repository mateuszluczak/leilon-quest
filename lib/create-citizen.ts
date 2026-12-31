import { and, eq, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { citizens, city, population, townRecords } from "./schema";
import { hasWorkingHealth } from "./names";
import { emitCityUpdate } from "@/lib/sse";

export function syncPopulation(conn: Pick<typeof db, "select" | "insert" | "update"> = db) {
  const alive = conn.select({ status: citizens.status }).from(citizens)
    .where(and(ne(citizens.status, "dead"), eq(citizens.draft, 0))).all();
  const counts = {
    // The legacy two-bucket census groups exhausted residents with the uninjured.
    healthy: alive.filter(c => hasWorkingHealth(c.status)).length,
    injured: alive.filter(c => c.status === "injured").length,
  };
  conn.insert(population).values({ id: 1, ...counts })
    .onConflictDoUpdate({ target: population.id, set: counts }).run();
  conn.update(city).set({ population: alive.length }).where(eq(city.id, 1)).run();
}

type NewCitizen = {
  firstName: string; lastName: string; age: number; race: string; gender: string;
  role: "citizen" | "homemaker" | "notable"; draft: number;
  traits?: import("./traits").CitizenTrait[];
  npcRole?: string; description?: string;
};

export function createCitizen(input: NewCitizen) {
  return createCitizens([input])[0];
}

export function createCitizens(inputs: NewCitizen[]) {
  const inserted = db.transaction(tx => {
    const rows = inputs.map(input => tx.insert(citizens).values(input).returning().get());
    const arrivals = inputs.filter(input => !input.draft);
    if (arrivals.length) {
      syncPopulation(tx);
      const gameDate = tx.select().from(city).where(eq(city.id, 1)).get()!.currentDate;
      const realTs = new Date().toISOString();
      for (const { firstName, lastName, race, gender, age, role } of arrivals) {
        tx.insert(townRecords).values({
          gameDate, realTs, type: "population",
          description: `${firstName} ${lastName} (${race}, ${gender}, age ${age}, ${role}) arrived in Leilon.`,
        }).run();
      }
    }
    return rows;
  });
  emitCityUpdate();
  return inserted;
}
