import { GoldIcon, MaterialsIcon, DaysIcon, CrewIcon } from "@/components/hud/CityIcons";
import { designName } from "./design-name";
import { useId, useRef, useState } from "react";
import { techTree } from "@/lib/tech-tree";
import { numerals } from "@/lib/guild";
import { useTranslation } from "@/lib/i18n";
import type { CitySnapshot } from "@/lib/types";
import { ArrowLeft, Info, Search, X } from "lucide-react";
import {useParchmentSound} from "@/components/hud/Parchment";
import { farmBlueprint } from "@/lib/game-data";
import {awaitsPlacement} from "@/lib/city-grid";
import { strategicId,rebuildNames,farmSizes, plotCrew, designs, limitMessage, constructionLimit, constructionSummary, type Capacity, type Design } from "@/lib/plots";
import { lotArt, variantsFor } from "./lot-art";

const sections=[
  {id:"house",pl:"Domy",en:"Housing",items:["house","houseM","houseL"]},
  {id:"farm",pl:"Produkcja",en:"Production",items:["farm","farmM","farmL"]},
  {id:"strategic",pl:"Strategiczne",en:"Strategic",items:["yard"]},
] as const;
function Illustration({design,variant}:{design:Design;variant?:string}){
  const parts=strategicId(design)?[{sprite:"/sprites/buildings/"+strategicId(design)+"-level_1.png",width:300,height:285,left:-150,top:-192}]:lotArt("P1",design,1,false,variant??variantsFor(design)[0]);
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

export function BuildTabs({pl,managing=false,switchTab,close}:{pl:boolean;managing?:boolean;switchTab:()=>void;close:()=>void}){
  return <div className="build-tabs">
    <button aria-pressed={!managing} onClick={managing?switchTab:undefined}>{pl?"Budowa":"Build"}</button>
    <button aria-pressed={managing} onClick={managing?undefined:switchTab}>{pl?"Rozbudowa":"Upgrades"}</button>
    <button aria-label={pl?"Zamknij":"Close"} onClick={close}><X size={18}/></button>
  </div>;
}

export function BuildCatalogue({snapshot,capacity,pl,yard,pick,close,free,manage}:{
  snapshot:CitySnapshot;capacity:Capacity;manage?:()=>void;pl:boolean;yard:boolean;pick:(key:Design,variant?:string)=>void;close:()=>void;free:boolean;
}){
  useParchmentSound();
  const [detail,show]=useState<Design>();
  const [query,search]=useState("");
  const [group,filter]=useState("all");
  const placeholder=pl?"Szukaj budynku…":"Search buildings…";
  const strategic:Design[]=yard?["yard"]:[];
  for(const key of Object.keys(rebuildNames) as (keyof typeof rebuildNames)[]){
    if(snapshot.buildings.some(b=>b.id===key&&awaitsPlacement(b))&&!snapshot.mapSettings.concealedBuildings.includes(key))strategic.push(key);
  }
  const available=sections.map(s=>({...s,items:s.id==="strategic"?strategic:s.items as readonly Design[]})).filter(s=>s.items.length);
  const items=available.flatMap(section=>{
    const title=pl?section.pl:section.en;
    return section.items.filter(key=>(group==="all"||section.id===group)&&
      (title+" "+designName(key,pl)).toLowerCase().includes(query.trim().toLowerCase()));
  });
  const fmt=new Intl.NumberFormat(pl?"pl-PL":"en-US",{maximumFractionDigits:1});
  const title=pl?"Katalog budowy":"Building catalogue";
  const limit=free?null:constructionLimit(capacity,!detail && items.some(key=>!!strategicId(key)&&key!=="residential"));
  const cards=detail?variantsFor(detail).map(variant=>({key:detail,variant})):items.map(key=>({key,variant:undefined}));
  return <aside className="build-book" data-parchment aria-label={title}>
    <header>
      {manage?<BuildTabs pl={pl} switchTab={manage} close={close}/>:<h2>{title}</h2>}
      {!free&&<span className="build-crew" title={constructionSummary(capacity,pl)+" · "+(pl?"Wydajność ekipy po uwzględnieniu doświadczenia, cech, wyczerpania i trwających prac.":"Crew capacity after experience, traits, exhaustion and ongoing work.")}>
        <CrewIcon label={pl?"Dostępna siła robocza":"Available workforce"}/>
        <span>{pl?"Dostępna siła robocza":"Available workforce"}</span>
        <strong>{fmt.format(capacity.free)} / {fmt.format(capacity.strength)}</strong>
      </span>}
      {free&&<small>{pl?"Sandbox · bez kosztów":"Sandbox · free"}</small>}
      {detail?<button onClick={()=>show(undefined)}><ArrowLeft size={16}/>{designName(detail,pl)} · {pl?"Wybierz wariant":"Choose appearance"}</button>:<>

      <nav>
        <button aria-pressed={group==="all"} onClick={()=>filter("all")}>{pl?"Wszystkie":"All"}</button>
        {available.map(s=><button key={s.id} aria-pressed={group===s.id} onClick={()=>filter(s.id)}>{pl?s.pl:s.en}</button>)}
      </nav>
      {(!manage||available.reduce((sum,s)=>sum+s.items.length,0)>9)&&<label><Search size={16}/><input aria-label={placeholder} placeholder={placeholder} value={query} onChange={e=>search(e.target.value)}/></label>}
      </>}
      {!manage&&<button style={{marginLeft:detail?"auto":undefined}} aria-label={pl?"Zamknij katalog":"Close catalogue"} onClick={close}><X size={18}/></button>}
    </header>
    {limit && <p role="status" className="catalogue-limit">{limitMessage(limit,capacity,pl)}</p>}
    <div className="plot-catalogue" key={detail??"catalogue"}>
      {!items.length&&<p>{pl?"Brak pasujących budynków.":"No matching buildings."}</p>}
      {cards.map(({key,variant},index)=>{
        const count=variantsFor(key).length;
        const {food,beds,size,days}=designs[key];
        const cost=designs[key];
        const farm=key in farmSizes?farmBlueprint[farmSizes[key as keyof typeof farmSizes]]:null;
        const card = <button disabled={!free && !!constructionLimit(capacity,!!strategicId(key)&&key!=="residential")} key={variant??key} onClick={()=>!variant&&count>1?show(key):pick(key,variant)}>
          <Illustration design={key} variant={variant}/>
          <strong>{variant?(pl?"Wariant ":"Variant ")+(index+1):designName(key,pl)}</strong>
          {!variant&&count>1&&<b className="build-options">{count} {pl?(count<5?"warianty":"wariantów"):"variants"}</b>}
          <small>{size.join(" × ")} · {farm?farm.workersMax+" × "+farm.foodPerWorker.toLocaleString(pl?"pl":"en")+(pl?" żywn./dzień":" food/day"):beds?(pl?"Miejsca":"Housing")+" +"+beds:key!=="yard"?(pl?"Odbudowa · I":"Rebuild · I"):(pl?"Materiały → złoto":"Materials into gold")}</small>
          {!free&&<span>
            <GoldIcon size={17}/>{cost.gold}
            <MaterialsIcon size={17}/>{cost.materials}
            <DaysIcon size={17}/>{days}
            <CrewIcon size={17}/>{plotCrew(key)}
          </span>}
        </button>;
        return strategicId(key) ? <YardCard siteId={strategicId(key)!} key={key} snapshot={snapshot}>{card}</YardCard> : card;
      })}
    </div>
  </aside>
}

function YardCard({siteId,snapshot, children}: {siteId:string;snapshot: CitySnapshot; children: React.ReactNode}) {
  const tr = useTranslation();
  const id = useId();
  const hint = useRef<HTMLDivElement>(null);
  const yard = techTree(snapshot).find(branch => branch.id === siteId);
  if (!yard?.steps.length) return children;

  function show(anchor: HTMLElement) {
    const panel = hint.current;
    if (!panel?.showPopover) return;
    if (!panel.matches(":popover-open")) panel.showPopover();
    const rect = anchor.getBoundingClientRect();
    panel.style.left = Math.max(8, Math.min(rect.right - panel.offsetWidth, innerWidth - panel.offsetWidth - 8)) + "px";
    panel.style.top = Math.max(8, rect.top - panel.offsetHeight - 6) + "px";
  }
  function hide() {
    hint.current?.hidePopover?.();
  }
  return <div className="yard-card"
    onPointerEnter={e => { if (e.pointerType === "mouse") show(e.currentTarget); }}
    onPointerLeave={e => { if (e.pointerType === "mouse") hide(); }}
    onBlur={hide}>
    {children}
    <button type="button" className="yard-info" aria-label={tr(yard.name)} aria-describedby={id}
      onFocus={e => { if (e.currentTarget.matches(":focus-visible")) show(e.currentTarget); }}
      onClick={e => show(e.currentTarget)}>
      <Info size={18}/>
    </button>
    <div popover="auto" ref={hint} id={id} role="tooltip" className="yard-hint">
      <b>{tr(yard.name)}</b>
      {yard.steps.map(step => <div key={step.tier}>
        <b>{numerals[step.tier]}</b>
        <div>{step.effects.map(effect => tr(effect)).join(" · ")}
          {step.feature && <div><b>{tr("Unlocks:")} {tr(step.feature)}</b> · {tr(step.description)}</div>}
        </div>
      </div>)}
    </div>
  </div>;
}
