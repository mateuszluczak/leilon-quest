import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { citizenMemories as memories, citizens, city } from "./schema";
import { emitCityUpdate } from "@/lib/sse";

export const positiveId = z.number().int().positive();
export const memoryVersion = z.strictObject({ memoryId: positiveId, revision: positiveId });
export const memoryInput = z.strictObject({
  content: z.string().trim().min(1).max(2000),
  gameDate: z.iso.date().optional().describe("Stored YYYY-MM-DD. Defaults to the city date for new entries. Omit to keep the original date on edit."),
  edit: memoryVersion.optional().describe("Only for corrections. Supply the existing memory ID and revision."),
});

export class CampaignError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

export function listMemories(citizenId: number) {
  return db.select().from(memories).where(eq(memories.citizenId, citizenId))
    .orderBy(desc(memories.gameDate), desc(memories.id)).all();
}

function versionMatches(citizenId: number, version: z.infer<typeof memoryVersion>) {
  return and(eq(memories.citizenId, citizenId), eq(memories.id, version.memoryId), eq(memories.revision, version.revision));
}

const conflict = () => new CampaignError("Memory changed or missing. Reload this citizen’s memories before editing.", 409);

export function saveMemory(citizenId: number, { content, gameDate, edit }: z.infer<typeof memoryInput>) {
  const saved = db.transaction(tx => {
    if (!tx.select({ id: citizens.id }).from(citizens).where(eq(citizens.id, citizenId)).get()) {
      throw new CampaignError("Citizen not found.", 404);
    }
    if (edit) {
      const updated = tx.update(memories).set({ content, gameDate, revision: edit.revision + 1 })
        .where(versionMatches(citizenId, edit)).returning().get();
      if (!updated) throw conflict();
      return updated;
    }
    const date = gameDate ?? tx.select().from(city).where(eq(city.id, 1)).get()!.currentDate;
    const existing = tx.select().from(memories).where(and(eq(memories.citizenId, citizenId),
      eq(memories.gameDate, date), eq(memories.content, content))).get();
    return existing ?? tx.insert(memories).values({ citizenId, gameDate: date, content }).returning().get();
  });
  emitCityUpdate();
  return saved;
}

export function deleteMemory(citizenId: number, version: z.infer<typeof memoryVersion>) {
  if (!db.delete(memories).where(versionMatches(citizenId, version)).run().changes) throw conflict();
  emitCityUpdate();
}
