import { isDmAuthenticated } from "@/lib/auth";
import { db } from "@/lib/db";
import { decideEvent, eventView } from "@/lib/city-events";
import { emitCityUpdate } from "@/lib/sse";
import { z } from "zod";

export async function GET() {
  if (!await isDmAuthenticated()) return new Response(null,{status:401});
  return Response.json(db.transaction(eventView),{headers:{"Cache-Control":"no-store"}});
}

const input = z.strictObject({action:z.enum(["roll","discard","approve","resolve","chance"]),pool:z.enum(["all","positive","negative"]).optional(),date:z.iso.date(),token:z.string().nullable()});
export async function POST(request: Request) {
  if (!await isDmAuthenticated()) return new Response(null,{status:401});
  const result = input.safeParse(await request.json().catch(()=>null));
  if (!result.success) return new Response(null,{status:400});
  const {action,date,token} = result.data;
  const ok = db.transaction(tx=>{
    if (!decideEvent(tx,action,token,date,result.data.pool)) return null;
    return eventView(tx);
  },{behavior:"immediate"});
  if (!ok) return new Response(null,{status:409});
  if (action === "resolve") emitCityUpdate();
  return Response.json(ok);
}
