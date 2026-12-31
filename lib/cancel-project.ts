import {eq} from "drizzle-orm";
import {db} from "@/lib/db";
import {buildings,city,townRecords} from "./schema";
import {plotProjects,readLand,setProjects} from "./plots";
import {PALISADE_PROJECT} from "./gates";
import {cancellation} from "./project-actions";
import {emitCityUpdate} from "@/lib/sse";

export function cancelProject(id:string,admin:boolean,expected?:string){
  const error=db.transaction(tx=>{
    const row=tx.select().from(city).where(eq(city.id,1)).get()!;
    if(!admin&&row.locked)return "locked";
    const sites=tx.select().from(buildings).all();
    const q=cancellation(row,sites,id);
    if(!q || (admin ? (id.startsWith("plot-")||expected!==undefined)&&q.due!==expected : JSON.stringify(q)!==expected))return "changed";
    const land=readLand(row.plotState);
    if(id.startsWith("plot-"))setProjects(land,plotProjects(land).filter(j=>"plot-"+j.id!==id));
    else if(id==="palisade")tx.delete(buildings).where(eq(buildings.id,PALISADE_PROJECT)).run();
    else tx.update(buildings).set({upgradePrevLevel:sites.find(b=>b.id===id)?.upgradePrevLevel==="rebuild"?"removed":null,upgradeEndDate:null,upgradeBuildersCount:null}).where(eq(buildings.id,id)).run();
    tx.update(city).set({plotState:JSON.stringify(land),gold:row.gold+q.gold,materials:row.materials+q.materials}).where(eq(city.id,1)).run();
    const name=sites.find(b=>b.id===id)?.name??(id==="palisade"?"Palisade":id);
    tx.insert(townRecords).values({type:"upgrade",gameDate:row.currentDate,realTs:new Date().toISOString(),
      description:`${name} construction cancelled. Refund: ${q.gold} gold, ${q.materials} materials.`,
      descriptionPl:`Przerwano prace (${name}). Zwrot: ${q.gold.toLocaleString("pl")} złota, ${q.materials.toLocaleString("pl")} materiałów.`}).run();
  },{behavior:"immediate"});
  if(error)return Response.json({error},{status:error==="locked"?423:409});
  emitCityUpdate();
  return Response.json({ok:true});
}
