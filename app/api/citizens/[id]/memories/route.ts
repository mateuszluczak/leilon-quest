import { eq } from "drizzle-orm";
import { isDmAuthenticated, isPlayerAuthenticated } from "@/lib/auth";
import { db } from "@/lib/db";
import { citizens } from "@/lib/schema";
import { listMemories } from "@/lib/citizen-memories";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!await isPlayerAuthenticated()) return new Response(null, { status: 401 });
  const id = Number((await params).id);
  const citizen = Number.isSafeInteger(id) && db.select().from(citizens).where(eq(citizens.id, id)).get();
  if (!citizen || ((citizen.draft || citizen.concealed) && !await isDmAuthenticated())) {
    return new Response(null, { status: 404 });
  }
  return Response.json(listMemories(id), { headers: { "Cache-Control": "private, no-store" } });
}
