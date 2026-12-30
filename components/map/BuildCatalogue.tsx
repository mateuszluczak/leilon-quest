import { GoldIcon, MaterialsIcon, DaysIcon, CrewIcon } from "@/components/hud/CityIcons";
import { designName } from "./design-name";
import { useState } from "react";
import { ArrowLeft, Search, X } from "lucide-react";
import {useParchmentSound} from "@/components/hud/Parchment";
import { farmBlueprint } from "@/lib/game-data";
import { farmSizes, plotCrew, designs, constructionSummary, type Capacity, type Design } from "@/lib/plots";
import { lotArt, variantsFor } from "./lot-art";

const sections=[
  {id:"house",pl:"Domy",en:"Housing",items:["house","houseM","houseL"]},
  {id:"farm",pl:"Produkcja",en:"Production",items:["farm","farmM","farmL"]},
  {id:"unique",pl:"Unikalne",en:"Unique",items:["yard"]},
] as const;
function Illustration({design,variant}:{design:Design;variant?:string}){
  const parts=design==="yard"?[{sprite:"/sprites/buildings/barge_yard-level_1.png",width:300,height:285,left:-150,top:-192}]:lotArt("P1",design,1,false,variant??variantsFor(design)[0]);
  const left=Math.min(...parts.map(p=>p.left)),top=Math.min(...parts.map(p=>p.top));
  const width=Math.max(...parts.map(p=>p.left+p.width))-left,height=Math.max(...parts.map(p=>p.top+p.height))-top;
  return <svg viewBox="0 0 180 136" aria-hidden className="build-sketch">
    <g fill="none" stroke="currentColor">
      <path d="M7 126V62Q7 22 90 5Q173 22 173 62V126Z" fill="#c69a50" fillOpacity=".15"/>
      <path d="M11 122V63Q11 25 90 9Q169 25 169 63V122Z" strokeWidth=".6"/>
      <circle cx="90" cy="73" r="44" fill="#dfb355" fillOpacity=".24" opacity=".5"/>
      {Array.from({length:31},(_,i)=><path key={i} d={i%2?"M90 26v-5":"M90 26v-10"} transform={`rotate(${i*6-90} 90 73)`} opacity=".55" strokeWidth=".75"/>)}
      <path d="M11 96l18-14 17 6 22-13 30 18 23-19 23 9 10-5 15 11v33H11Z" fill="currentColor" opacity=".15"/>
      <path d="M11 104q27-13 48-5t64 0q20-10 46-5M11 114q20-8 52-5m57-2 49-5M31 49q5-2 9 4 2-7 8-7m88 11q4-3 6 0 1-4 6-5" opacity=".6"/>
    </g>
    <svg x="17" y="23" width="146" height="108" viewBox={[left,top,width,height].join(" ")} preserveAspectRatio="xMidYMax meet">
      {parts.map(p=><image key={p.sprite} href={p.sprite} x={p.left} y={p.top} width={p.width} height={p.height}/>)}
    </svg>
  </svg>;
}

export function BuildCatalogue({capacity,pl,yard,pick,close,free,manage}:{
  capacity:Capacity;manage?:()=>void;pl:boolean;yard:boolean;pick:(key:Design,variant?:string)=>void;close:()=>void;free:boolean;
}){
  useParchmentSound();
  const [detail,show]=useState<Design>();
  const [query,search]=useState("");
  const [group,filter]=useState("all");
  const placeholder=pl?"Szukaj budynku…":"Search buildings…";
  const available=sections.filter(s=>s.id!=="unique"||yard);
  const items=available.flatMap(section=>{
    const title=pl?section.pl:section.en;
    return section.items.filter(key=>(group==="all"||section.id===group)&&
      (title+" "+designName(key,pl)).toLowerCase().includes(query.trim().toLowerCase()));
  });
  const fmt=new Intl.NumberFormat(pl?"pl-PL":"en-US",{maximumFractionDigits:2});
  const title=pl?"Katalog budowy":"Building catalogue";
  const cards=detail?variantsFor(detail).map(variant=>({key:detail,variant})):items.map(key=>({key,variant:undefined}));
  return <aside className="build-book" data-parchment aria-label={title}>
    <header>
      <h2>{title}</h2>
      {!free&&<span className="build-crew" title={constructionSummary(capacity,pl)+" · "+(pl?"Wydajność ekipy po uwzględnieniu doświadczenia, cech, wyczerpania i trwających prac.":"Crew capacity after experience, traits, exhaustion and ongoing work.")}>
        <CrewIcon label={pl?"Dostępna siła robocza":"Available workforce"}/>
        <span>{pl?"Dostępna siła robocza":"Available workforce"}</span>
        <strong>{fmt.format(capacity.free)} / {fmt.format(capacity.strength)}</strong>
      </span>}
      {free&&<small>{pl?"Sandbox · bez kosztów":"Sandbox · free"}</small>}
      {detail?<button onClick={()=>show(undefined)}><ArrowLeft size={16}/>{designName(detail,pl)} · {pl?"Wybierz wariant":"Choose appearance"}</button>:<>
      {manage&&<button onClick={manage}>{pl?"Działki":"Plots"}</button>}
      <nav>
        <button aria-pressed={group==="all"} onClick={()=>filter("all")}>{pl?"Wszystkie":"All"}</button>
        {available.map(s=><button key={s.id} aria-pressed={group===s.id} onClick={()=>filter(s.id)}>{pl?s.pl:s.en}</button>)}
      </nav>
      <label><Search size={16}/><input aria-label={placeholder} placeholder={placeholder} value={query} onChange={e=>search(e.target.value)}/></label>
      </>}
      <button style={{marginLeft:detail?"auto":undefined}} aria-label={pl?"Zamknij katalog":"Close catalogue"} onClick={close}><X size={18}/></button>
    </header>
    <div className="plot-catalogue" key={detail??"catalogue"}>
      {!items.length&&<p>{pl?"Brak pasujących budynków.":"No matching buildings."}</p>}
      {cards.map(({key,variant},index)=>{
        const count=variantsFor(key).length;
        const {food,beds,size,days}=designs[key];
        const cost=designs[key];
        const farm=key in farmSizes?farmBlueprint[farmSizes[key as keyof typeof farmSizes]]:null;
        return <button key={variant??key} onClick={()=>!variant&&count>1?show(key):pick(key,variant)}>
          <Illustration design={key} variant={variant}/>
          <strong>{variant?(pl?"Wariant ":"Variant ")+(index+1):designName(key,pl)}</strong>
          {!variant&&count>1&&<b className="build-options">{count} {pl?(count<5?"warianty":"wariantów"):"variants"}</b>}
          <small>{size.join(" × ")} · {farm?farm.workersMax+" × "+farm.foodPerWorker.toLocaleString(pl?"pl":"en")+(pl?" żywn./dzień":" food/day"):beds?(pl?"Miejsca":"Housing")+" +"+beds:(pl?"Tylko na Nabrzeżu":"Waterfront only")}</small>
          {!free&&<span>
            <GoldIcon size={17}/>{cost.gold}
            <MaterialsIcon size={17}/>{cost.materials}
            <DaysIcon size={17}/>{days}
            <CrewIcon size={17}/>{plotCrew(key)}
          </span>}
        </button>
      })}
    </div>
  </aside>
}
