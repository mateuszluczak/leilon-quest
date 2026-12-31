import {demolitionPreview} from "@/lib/demolition-preview";
import {eq} from "drizzle-orm";
import {z} from "zod";
import {isPlayerAuthenticated} from "@/lib/auth";
import {db} from "@/lib/db";
import {city,buildings,townRecords} from "@/lib/schema";
import {cancelProject} from "@/lib/cancel-project";
import {canDemolish} from "@/lib/project-actions";
import {checkConstruction,constructionCapacity,demolition,readLand} from "@/lib/plots";
import {addDays} from "@/lib/harptos";
import {roster} from "@/lib/roster";
import {withWorkforce} from "@/lib/trades";
import {emitCityUpdate} from "@/lib/sse";

export async function GET(request:Request){
  if(!await isPlayerAuthenticated())return Response.json({error:"auth"},{status:401});
  const id=new URL(request.url).searchParams.get("id");
  if(!id)return Response.json({error:"invalid"},{status:400});
  const result=db.transaction(tx=>{
    const row=tx.select().from(city).where(eq(city.id,1)).get()!;
    return demolitionPreview(id,row,tx.select().from(buildings).all(),roster(tx));
  });
  return result?Response.json(result,{headers:{"Cache-Control":"no-store"}})
    :Response.json({error:"changed"},{status:409});
}

const schema=z.object({id:z.string(),action:z.enum(["cancel","demolish"]),expected:z.string()});
export async function POST(request:Request){
  if(!await isPlayerAuthenticated())return Response.json({error:"auth"},{status:401});
  if(!request.headers.get("content-type")?.startsWith("application/json"))return new Response(null,{status:415});
  const body=schema.safeParse(await request.json().catch(()=>null));
  if(!body.success)return Response.json({error:"invalid"},{status:400});
  const {id,action,expected}=body.data;
  if(action==="cancel")return cancelProject(id,false,expected);
  const error=db.transaction(tx=>{
    const row=tx.select().from(city).where(eq(city.id,1)).get()!;
    if(row.locked)return "locked";
    const sites=withWorkforce(tx.select().from(buildings).all(),roster(tx),!!row.professionsEnabled,row.currentDate);
    const site=sites.find(b=>b.id===id);
    if(!site||!canDemolish(site)||site.level!==expected||JSON.parse(row.hiddenBuildings).includes(id)||JSON.parse(row.concealedBuildings).includes(id))return "changed";
    const reason=checkConstruction(constructionCapacity(row,sites,readLand(row.plotState)),2,id!=="residential");
    if(reason)return reason;
    if(row.gold<demolition.gold)return "cost";
    tx.update(buildings).set({upgradePrevLevel:"demolition",upgradeEndDate:addDays(row.currentDate,demolition.days),upgradeBuildersCount:2}).where(eq(buildings.id,id)).run();
    tx.update(city).set({gold:row.gold-demolition.gold}).where(eq(city.id,1)).run();
    tx.insert(townRecords).values({type:"upgrade",gameDate:row.currentDate,realTs:new Date().toISOString(),
      description:`${site.name} demolition started. Cost: ${demolition.gold} gold, 0 materials.`,
      descriptionPl:`Rozpoczęto rozbiórkę (${site.name}). Koszt: ${demolition.gold} złota.`}).run();
  },{behavior:"immediate"});
  if(error)return Response.json({error},{status:error==="locked"?423:409});
  emitCityUpdate();
  return Response.json({ok:true});
}
