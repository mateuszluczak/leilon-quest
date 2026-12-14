import { eq } from "drizzle-orm";
import { z } from "zod";
import { isDmAuthenticated } from "@/lib/auth";
import { db } from "@/lib/db";
import { citizens } from "@/lib/schema";
import { emitCityUpdate } from "@/lib/sse";
import { compatibleTraits, DISCOVERY_DAYS, MAX_TRAITS, RACES, TRAIT_IDS } from "@/lib/traits";

const id = z.enum(TRAIT_IDS);
const payload = z.strictObject({
  racialOverride: z.enum(RACES).nullable(),
  expectedOverride: z.enum(RACES).nullable(),
  expected: z.array(z.strictObject({ id, days: z.number().int().min(0).max(14), revealed: z.boolean() })).max(MAX_TRAITS),
  traits: z.array(z.strictObject({ id, revealed: z.boolean() })).max(MAX_TRAITS)
    .refine(items => compatibleTraits(items.map(t => t.id))),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!await isDmAuthenticated()) return Response.json({ error: "Unauthorised" }, { status: 401 });
  const citizenId = Number((await params).id);
  const input = payload.safeParse(await request.json().catch(() => null));
  if (!Number.isSafeInteger(citizenId) || citizenId <= 0 || !input.success) {
    return Response.json({ error: "Invalid citizen or trait combination." }, { status: 400 });
  }
  const { expected, traits, racialOverride, expectedOverride } = input.data;
  const result = db.transaction(tx => {
    const citizen = tx.select().from(citizens).where(eq(citizens.id, citizenId)).get();
    if (!citizen) return Response.json({ error: "Citizen not found." }, { status: 404 });
    if (expectedOverride !== citizen.racialOverride || expected.length !== citizen.traits.length || expected.some((t, i) =>
      t.revealed !== citizen.traits[i].revealed || t.id !== citizen.traits[i].id || t.days !== citizen.traits[i].days)) {
      return Response.json({ error: "Traits changed. Reopen this editor to load the latest progress." }, { status: 409 });
    }
    const next = traits.map(({ id, revealed }, slot) => {
      const previous = citizen.traits.find(t => t.id === id);
      const days = previous && !previous.revealed ? previous.days : 0;
      return { id, days, revealed: revealed || days >= DISCOVERY_DAYS[slot] };
    });
    tx.update(citizens).set({ traits: next, racialOverride }).where(eq(citizens.id, citizenId)).run();
    return null;
  });
  if (result) return result;
  emitCityUpdate();
  return Response.json({ ok: true });
}
