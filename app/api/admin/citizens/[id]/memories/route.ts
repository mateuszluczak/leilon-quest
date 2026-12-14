import { ZodError } from "zod";
import { isDmAuthenticated } from "@/lib/auth";
import { CampaignError, deleteMemory, memoryInput, memoryVersion, positiveId, saveMemory } from "@/lib/citizen-memories";

type Context = { params: Promise<{ id: string }> };

async function change(request: Request, { params }: Context) {
  if (!await isDmAuthenticated()) return new Response(null, { status: 401 });
  const id = positiveId.safeParse(Number((await params).id));
  const body = await request.json().catch(() => null);
  if (!id.success) return new Response(null, { status: 400 });
  try {
    if (request.method === "DELETE") {
      deleteMemory(id.data, memoryVersion.parse(body));
      return new Response(null, { status: 204 });
    }
    return Response.json(saveMemory(id.data, memoryInput.parse(body)));
  } catch (error) {
    if (error instanceof CampaignError) return Response.json({ error: error.message }, { status: error.status });
    if (error instanceof ZodError) return Response.json({ error: "Invalid memory." }, { status: 400 });
    throw error;
  }
}

export { change as POST, change as DELETE };
