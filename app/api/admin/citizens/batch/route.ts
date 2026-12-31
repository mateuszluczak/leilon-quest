import { z } from "zod";
import { isDmAuthenticated } from "@/lib/auth";
import { BATCH_LIMIT } from "@/lib/citizen-batch";
import { createCitizens } from "@/lib/create-citizen";
import { compatibleTraits, MAX_TRAITS, RACES, TRAIT_IDS } from "@/lib/traits";

const name = z.string().trim().min(1).max(80);
const batch = z.array(z.strictObject({
  firstName: name, lastName: name,
  race: z.enum(RACES), gender: z.enum(["male", "female"]),
  age: z.number().int().min(0).max(120),
  traits: z.array(z.enum(TRAIT_IDS)).max(MAX_TRAITS).refine(compatibleTraits),
})).min(1).max(BATCH_LIMIT);

export async function POST(request: Request) {
  if (!await isDmAuthenticated()) return Response.json({ error: "Unauthorised" }, { status: 401 });
  const result = batch.safeParse(await request.json().catch(() => null));
  if (!result.success) return Response.json({ error: "Invalid group" }, { status: 400 });
  const added = createCitizens(result.data.map(person => ({
    ...person, role: "citizen", draft: 0,
    traits: person.traits.map(id => ({ id, days: 0, revealed: false })),
  })));
  return Response.json({ count: added.length });
}
