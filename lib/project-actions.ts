import { BUILDING_BLUEPRINTS, homes, homeStep, palisadeUpgrade } from "./game-data";
import { PALISADE_PROJECT } from "./gates";
import { ruinDemolition, demolition, designs, designAt, plotProjects, readLand } from "./plots";
import { daysBetween } from "./resources";
import type { Building, City } from "./schema";

export function canDemolish(site:Building){
  return !site.upgradeEndDate && site.level!=="ruined" && !["settlers_camp","builders_guild","tower_of_talivar","palisade",PALISADE_PROJECT].includes(site.id)
    && !!BUILDING_BLUEPRINTS[site.id]?.ruined.upgradeCost;
}

export function cancellation(city:City, sites:Building[], id:string){
  const land=readLand(city.plotState);
  const job=plotProjects(land).find(j=>"plot-"+j.id===id);
  const site=sites.find(b=>b.id===(id==="palisade"?PALISADE_PROJECT:id));
  const due=job?.due??site?.upgradeEndDate;
  if(!due)return null;
  const design=job && designAt(land,job.id);
  const stats=site && BUILDING_BLUEPRINTS[site.id]?.[site.level];
  const wall=id==="palisade"?palisadeUpgrade(city.palisadeLevel):null;
  const clearing=job?.target===0||site?.upgradePrevLevel==="demolition";
  const price=clearing?(job?.salvage?ruinDemolition:demolition):job&&design?
    job.target===1?designs[design]:design in homes?homeStep(design as keyof typeof homes,job.target):null
    :wall?{...wall.cost,days:wall.days}:stats?.upgradeCost?{...stats.upgradeCost,days:stats.upgradeDays}:null;
  if(!price?.days)return null;
  const remaining=Math.min(price.days,Math.max(0,daysBetween(city.currentDate,due)));
  const refund=(value:number)=>Math.round(value*10*remaining/price.days)/10;
  return {id,due,clearing,days:price.days,elapsed:price.days-remaining,
    gold:refund(price.gold),materials:refund(price.materials),paidGold:price.gold,paidMaterials:price.materials};
}

export function cancelWarning(q:NonNullable<ReturnType<typeof cancellation>>,pl:boolean){
  const n=(v:number)=>v.toLocaleString(pl?"pl":"en",{maximumFractionDigits:1});
  return pl?`Postęp przepadnie (dni: ${q.elapsed}/${q.days}). Zwrot: ${n(q.gold)} złota i ${n(q.materials)} materiałów. Utrata: ${n(q.paidGold-q.gold)} złota i ${n(q.paidMaterials-q.materials)} materiałów.`
    :`Progress will be lost (${q.elapsed}/${q.days} days). Refund: ${q.gold} gold and ${q.materials} materials. Lost: ${n(q.paidGold-q.gold)} gold and ${n(q.paidMaterials-q.materials)} materials.`;
}
