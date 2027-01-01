import { strategicId,plotProjects, setProjects } from "@/lib/plots";
import { variantsFor } from "@/components/map/lot-art";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { isPlayerAuthenticated } from "@/lib/auth";
import { db } from "@/lib/db";
import { plotsOnLand, sitePosition } from "@/lib/city-grid";
import { city, buildings, townRecords, quests } from "@/lib/schema";
import { emitCityUpdate } from "@/lib/sse";
import { roster } from "@/lib/roster";
import { withWorkforce } from "@/lib/trades";
import { designs, type Design, plots, plotLevel, planPlot, readLand } from "@/lib/plots";
import { formatHarptosDate } from "@/lib/harptos";

const requestSchema=z.object({
  clearLevel:z.number().int().positive().optional(),
  variant:z.string().optional(),
  design:z.enum(Object.keys(designs) as [Design,...Design[]]).default("house"), id:z.string(), target:z.number().int(), due:z.string(), gold:z.number(), materials:z.number()
});
export async function POST(request:Request) {
  if(!await isPlayerAuthenticated())return Response.json({error:"auth"},{status:401});
  if(!request.headers.get("content-type")?.startsWith("application/json"))return new Response(null,{status:415});
  const body=requestSchema.safeParse(await request.json().catch(()=>null));
  if(!body.success)return Response.json({error:"invalid"},{status:400});
  const variants=body.data.target===1?variantsFor(body.data.design):[];
  const variant=body.data.variant??variants[0];
  if(variant!==undefined&&!variants.includes(variant))return Response.json({error:"invalid"},{status:400});
  const plot=plots.find(p=>p.id===body.data.id);
  if(!plot)return Response.json({error:"invalid"},{status:404});
  const error=db.transaction(tx=>{
    const row=tx.select().from(city).where(eq(city.id,1)).get()!;
    const sites=withWorkforce(tx.select().from(buildings).all(),roster(tx),row.professionsEnabled===1,row.currentDate);
    const land=readLand(row.plotState);
    if(body.data.target===0 && body.data.clearLevel!==(plotLevel(plot,land)>0?plotLevel(plot,land):undefined))return "changed";
    const plan=planPlot(plot,land,row,sites,body.data.design,body.data.target===0 && plotLevel(plot,land)>0);
    if(!plan)return "changed";
    if(plan.blocked)return plan.blocked;
    const {gold,materials,due,target}=plan;
    if(gold!==body.data.gold||materials!==body.data.materials||due!==body.data.due||target!==body.data.target)return "changed";
    const yard=sites.find(b=>b.id===strategicId(body.data.design));
    if(yard){
      const site=plotsOnLand.find(s=>s.id===plot.id);
      if(!site)return "changed";
      if(yard.upgradeQuestId && tx.select().from(quests).where(eq(quests.id,yard.upgradeQuestId)).get()?.status!=="completed")return "quest";
      tx.update(buildings).set({...sitePosition(yard,site.cell),upgradeEndDate:due,
        upgradePrevLevel:"rebuild",upgradeBuildersCount:plan.required})
        .where(eq(buildings.id,yard.id)).run();
      const hidden=(JSON.parse(row.hiddenBuildings) as string[]).filter(id=>id!==yard.id);
      tx.update(city).set({hiddenBuildings:JSON.stringify(hidden)}).where(eq(city.id,1)).run();
    }else setProjects(land,[...plotProjects(land),{id:plot.id,due,target,...(target===0&&plotLevel(plot,land)<0?{salvage:10}:{}),...(target===1?{design:body.data.design,variant}:{})}]);
    tx.update(city).set({gold:row.gold-gold,materials:row.materials-materials,plotState:JSON.stringify(land)}).where(eq(city.id,1)).run();
    tx.insert(townRecords).values({type:"upgrade",gameDate:row.currentDate,realTs:new Date().toISOString(),
      description:`${yard?yard.name:(designs[body.data.design].food?"Farm ":"Plot ")+plot.id} construction begun toward ${target?"Level "+target:"cleared land"}. Cost: ${gold} gold, ${materials} materials. Due: ${formatHarptosDate(due)}.`}).run();
  },{behavior:"immediate"});
  if(error)return Response.json({error},{status:error==="locked"?423:409});
  emitCityUpdate();
  return Response.json({ok:true});
}
