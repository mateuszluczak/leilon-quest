import { useEffect, useRef } from "react";
import { useTranslation } from "@/lib/i18n";
import type { DemolitionPreview } from "@/lib/demolition-preview";
import { demolition } from "@/lib/plots";
import { warehouseLimits } from "@/lib/storage";
import { techTree } from "@/lib/tech-tree";
import type { CitySnapshot } from "@/lib/types";

export function DemolitionSummary({preview,snapshot}:{preview:DemolitionPreview;snapshot:CitySnapshot}){
  const panel=useRef<HTMLElement>(null);
  useEffect(()=>{panel.current?.scrollIntoView({block:"nearest"})},[]);
  const tr=useTranslation(),pl=tr.language==="pl";
  const {before,after,assigned,storage,services}=preview;
  const number=new Intl.NumberFormat(pl?"pl":"en",{maximumFractionDigits:1});
  const branch=services&&techTree(snapshot).find(b=>b.id===services);
  const lost=branch?branch.steps.flatMap(step=>step.tier<=branch.current&&step.feature?[tr(step.feature)]:[]):[];
  if(services==="temple")lost.push(pl?"Leczenie rannych":"Healing the injured");
  const rows:[keyof typeof before,string,string][]=[
    ["capacity","Miejsca w domach","Housing capacity"],["settlers","Bez dachu nad głową","Unhoused"],
    ["graves","Miejsca na cmentarzu","Grave capacity"],["unburied","Bez pochówku","Unburied"],
    ["security","Bezpieczeństwo","Security"],["morale","Morale","Morale"],
    ["gold","Bilans złota / dzień","Net gold / day"],["materials","Bilans materiałów / dzień","Net materials / day"],
    ["food","Bilans żywności / dzień","Net food / day"],["wages","W tym płace / dzień","Includes wages / day"],
  ];
  return <section ref={panel} className="demolition-summary" role="status">
    <strong>{pl?"Skutki rozbiórki":"Demolition impact"}</strong>
    <dl>
      {rows.map(([key,polish,english])=>{
        const a=number.format(before[key]),b=number.format(after[key]);
        if(a===b)return null;
        const worse=(after[key]<before[key])!==["settlers","unburied","wages"].includes(key);
        return <div key={key}><dt>{pl?polish:english}</dt><dd>{a} → <b className={worse?"text-[#942c21]":"text-[#326042]"}>{b}</b></dd></div>;
      })}
      {storage!==null&&<div><dt>{pl?"Limit każdego zasobu":"Capacity per resource"}</dt><dd>{storage} → {warehouseLimits.ruined}</dd></div>}
      {assigned>0&&<div><dt>{pl?"Osoby tracące przydział":"Assignments lost"}</dt><dd>{assigned}</dd></div>}
    </dl>
    {storage!==null&&<p>{pl?"Obecne zapasy zostaną zachowane.":"Existing stocks will be preserved."}</p>}
    {lost.length>0&&<p>{pl?"Utracone możliwości":"Lost services"} · {lost.join(", ")}</p>}
    <small>{pl?"Prognoza przy obecnej obsadzie. Bilans uwzględnia płace.":"Based on current staffing. Net rates include wages."}</small>
    <p className="build-warning">{pl?
      `Rozbiórka kosztuje ${demolition.gold} złota, trwa dzień i wymaga 2 budowniczych. Stracisz wszystkie poziomy budynku. Działka zostanie zwolniona.`:
      `Demolition costs ${demolition.gold} gold and takes 2 builders one day. All levels will be lost and the plot cleared.`}</p>
  </section>;
}
