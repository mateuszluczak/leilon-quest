import { eq } from "drizzle-orm";
import { z } from "zod";
import { isPlayerAuthenticated } from "@/lib/auth";
import { db } from "@/lib/db";
import { PALISADE_PROJECT } from "@/lib/gates";
import { formatHarptosDate } from "@/lib/harptos";
import { playerUpgrade } from "@/lib/player-upgrade";
import { roster } from "@/lib/roster";
import { buildings, city, quests, townRecords } from "@/lib/schema";
import { emitCityUpdate } from "@/lib/sse";
import { withWorkforce } from "@/lib/trades";

const schema=z.object({id:z.string(),next:z.string(),required:z.number(),due:z.string(),gold:z.number(),materials:z.number()}).strict();

export async function POST(request:Request){
  if(!await isPlayerAuthenticated())return Response.json({error:"auth"},{status:401});
  if(!request.headers.get("content-type")?.startsWith("application/json"))return new Response(null,{status:415});
  const body=schema.safeParse(await request.json().catch(()=>null));
  if(!body.success)return Response.json({error:"invalid"},{status:400});
  const {id}=body.data;
  const error=db.transaction(tx=>{
    const row=tx.select().from(city).where(eq(city.id,1)).get()!;
    if(row.locked)return "locked";
    const sites=withWorkforce(tx.select().from(buildings).all(),roster(tx),row.professionsEnabled===1,row.currentDate);
    const quest=sites.find(b=>b.id===id)?.upgradeQuestId;
    const complete=!quest||tx.select().from(quests).where(eq(quests.id,quest)).get()?.status==="completed";
    const plan=playerUpgrade(row,sites,id,complete);
    if(!plan)return "changed";
    if(plan.blocked)return plan.blocked;
    const {gold,materials,due,required,next}=plan.quote;
    if(gold!==body.data.gold||materials!==body.data.materials||due!==body.data.due||required!==body.data.required||next!==body.data.next)return "changed";
    const work={upgradePrevLevel:plan.level,upgradeEndDate:due,upgradeBuildersCount:required};
    if(id==="palisade")tx.insert(buildings).values({id:PALISADE_PROJECT,name:plan.name,level:plan.level,...work}).run();
    else tx.update(buildings).set(work).where(eq(buildings.id,id)).run();
    tx.update(city).set({gold:row.gold-gold,materials:row.materials-materials}).where(eq(city.id,1)).run();
    tx.insert(townRecords).values({type:"upgrade",gameDate:row.currentDate,realTs:new Date().toISOString(),
      description:plan.name+" construction begun toward "+plan.target+". Cost: "+gold+" gold, "+materials+" materials. Due: "+formatHarptosDate(due)+"."}).run();
  },{behavior:"immediate"});
  if(error)return Response.json({error},{status:error==="locked"?423:409});
  emitCityUpdate();
  return Response.json({ok:true});
}
