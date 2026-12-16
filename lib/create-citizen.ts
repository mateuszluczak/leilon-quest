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
  npcRole?: string; description?: string;
};

export function createCitizen(input: NewCitizen) {
  const inserted = db.transaction(tx => {
    const citizen = tx.insert(citizens).values(input).returning().get();
    if (!input.draft) {
      syncPopulation(tx);
      const { firstName, lastName, race, gender, age, role } = input;
      tx.insert(townRecords).values({
        gameDate: tx.select().from(city).where(eq(city.id, 1)).get()!.currentDate,
        realTs: new Date().toISOString(),
        type: "population",
        description: `${firstName} ${lastName} (${race}, ${gender}, age ${age}, ${role}) arrived in Leilon.`,
      }).run();
    }
    return citizen;
  });
  emitCityUpdate();
  return inserted;
}
