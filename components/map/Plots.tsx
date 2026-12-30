"use client";
import { ResourceIcon, CrewIcon, GoldIcon, MaterialsIcon, DaysIcon } from "@/components/hud/CityIcons";
import { playerUpgrade } from "@/lib/player-upgrade";
import { plotProjects, constructionSummary, constructionCapacity } from "@/lib/plots";
import { WorkerSection, BuildingPopup, HouseInfo, UpgradePrice, Section } from "./BuildingModal";
import { useState, useMemo } from "react";
import { lotArt, variantsFor } from "./lot-art";
import { designName, houseName } from "./design-name";
import { BuildCatalogue } from "./BuildCatalogue";
import { buildingDistrict, districts, type District, unbuiltYard, yardPosition, halfWidth, halfHeight, lotCells, type Cell } from "@/lib/city-grid";
import type { BuildSandbox } from "./useBuildSandbox";
import { PALISADE_PROJECT } from "@/lib/gates";
import { calculateDailyRates } from "@/lib/resources";
import { workplaceBlueprint, producesResources } from "@/lib/game-data";
import { Wheat, Anvil, Landmark, Hammer, House, LandPlot, X, Clock3 } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { formatHarptosDate } from "@/lib/harptos";
import { beds, designs, designAt, lotGrid, type Design, mapRatio as r, planPlot, plotLevel, plotById, plots, type Land } from "@/lib/plots";
import type { BuildingWithNpcs, CitySnapshot } from "@/lib/types";


export type PlotView={ sandbox?:boolean; inspectLot?:(id:string,rect:DOMRect)=>void; design:Design;variant?:string;setDesign:(d:Design,variant?:string)=>void; land:Land; open:boolean; selected:string; filter:string; choose:(id:string)=>void };
const roman=["","I","II","III"];
function category(b:BuildingWithNpcs,concealed:string[]){
  if(concealed.includes(b.id))return "unique";
  if(b.id==="residential")return "house";
  if(["tavern","market","temple","fishery","barge_yard"].includes(b.id))return "unique";
  return producesResources(b)?"production":"unique";
}
function Ruins({size}:{size:number}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
    <path d="M2 21h20M4 21V4h5v4l4 2-2 4 5-1 1-4h3v12M8 21v-3a3 3 0 0 1 6 0v3M4 10h3M17 17h3"/>
  </svg>
}
const place=(level:number)=>level<0?"ruin":level===0?"empty":"house";
export function projectSite(id:string){
  const p=plots.find(p=>p.id===id);
  if(p)return {mapX:p.x*r,mapY:p.y*r,spriteSize:p.w*r,spriteHeight:p.h*r};
}

export function PlotTargets({view,scale,buildings,hidden,concealed,inspect}:{
  view:PlotView;scale:number;buildings:BuildingWithNpcs[];hidden:string[];concealed:string[];
  inspect:(b:BuildingWithNpcs,rect:DOMRect)=>void;
}){
  const tr=useTranslation(),pl=tr.language==="pl";
  const {land,selected,filter,choose}=view;
  const {design}=view;
  const {sites:grid,free,targets,fragments}=useMemo(()=>lotGrid(buildings,land,design),[buildings,land,design]);
  const yard=buildings.find(unbuiltYard);
  const [hover,setHover]=useState("");
  const showFree=filter==="empty" && (design!=="yard"||!!yard);
  const preview=free.find(s=>s.id===hover)??free.find(s=>s.id===selected);
  const path=(c:Cell)=>"M"+c.x+" "+(c.y-halfHeight)+"l26 14-26 14-26-14Z";
  const ghost=preview && (design==="yard" ? yard?
    [{width:yard.spriteSize,height:yard.spriteHeight||yard.spriteSize,sprite:"/sprites/buildings/barge_yard-level_1.png",left:-yard.spriteSize/2,top:yardPosition(yard,preview.cell).mapY-preview.cell.y}]:[]:
    lotArt(preview.id,design,1,false,view.variant??variantsFor(design)[0]));
  const paths=useMemo(()=>targets.map(({id,cell})=><path key={cell.i+","+cell.j} d={path(cell)} className="plot-free" data-plot={id}
        onPointerEnter={()=>setHover(id)} onPointerLeave={()=>setHover("")} onClick={()=>choose(id)}/>),[targets,choose]);
  return <div className="plot-targets">
    {showFree && <svg aria-hidden className="absolute inset-0" width="4096" height="2806">
      <path d={fragments.map(path).join(" ")} fill="#fff" fillOpacity=".03" stroke="#fff" strokeOpacity=".15" pointerEvents="none"/>
      {paths}
      {preview && ghost && <g pointerEvents="none">
        <path d={lotCells(preview.cell,designs[design].size).map(path).join(" ")} stroke="#fff" strokeWidth="2" fill="#fff" fillOpacity=".09"/>
        {ghost.map((piece,i)=><image key={i} href={piece.sprite} x={preview.cell.x+piece.left} y={preview.cell.y+piece.top} width={piece.width} height={piece.height} opacity="1"/>)}
      </g>}
    </svg>}
    {Array.from(grid,([key,cells])=>{
    const p=plots.find(p=>p.id===key),building=buildings.find(b=>b.id===key);
    if(building && hidden.includes(key))return null;
    const farm=p && designs[designAt(land,key)].food>0;
    const level=p?plotLevel(p,land):0,kind=building?category(building,concealed):farm?"production":place(level);
    if(filter==="empty" && design!=="house")return null;
    if(filter!=="all" && filter!==kind)return null;
    const working=plotProjects(land).some(job=>job.id===key);
    const Icon=farm?Wheat:kind==="house"?House:kind==="production"?Anvil:building?Landmark:working?Hammer:level<0?Ruins:level?House:LandPlot;
    const district=p?.zone??buildingDistrict(key,cells);
    const title=(pl?districts[district]:district)+" · "+(p?(pl?"Działka ":"Plot ")+key:
      (concealed.includes(key)?"???":tr(building?.name))+" · "+cells.length+" "+(pl?(cells.length===1?"pole":cells.length<5?"pola":"pól"):(cells.length===1?"cell":"cells")));
    const cols=new Set(cells.map(c=>c.i)).size,rows=cells.length/cols;
    const x=cells.reduce((sum,c)=>sum+c.x,0)/cells.length;
    const y=cells.reduce((sum,c)=>sum+c.y,0)/cells.length;
    return <button className="plot-target" key={key} type="button" aria-label={title} title={title}
      data-plot={key} data-kind={working?"work":kind} aria-pressed={selected===key}
      style={{left:x-halfWidth,top:y-halfHeight,width:2*halfWidth,height:2*halfHeight}}
      onClick={e=>building?inspect(building,e.currentTarget.getBoundingClientRect()):view.inspectLot?.(key,e.currentTarget.getBoundingClientRect())}>
      <span className="plot-parcel" style={{width:cols*halfWidth,height:rows*halfWidth,
        transform:"translate(-50%,-50%) matrix(1,"+halfHeight/halfWidth+",-1,"+halfHeight/halfWidth+",0,0)"}}/>
      <span className="plot-pin" data-counter-scale="" style={{transform:"translate(-50%,-50%) scale(var(--inverse-zoom,"+1/scale+"))"}}>
        <Icon size={15}/>{!building&&!farm&&!working&&roman[level]}
      </span>
    </button>;
  })}</div>
}

const notices: Record<string,[string,string]>={
  quest:["Najpierw ukończ wymagane zadanie.","Complete the required quest first."],
  busy:["Osiągnięto limit budów.","Construction limit reached."],
  strategic:["Osiągnięto limit budów strategicznych.","Strategic construction limit reached."],
  crew:["Brakuje wolnych budowniczych.","Not enough available builders."],
  locked:["MG wstrzymał zmiany.","Changes are locked."],
  guild:["Wymagany poziom Gildii Budowniczych","Required Builders’ Guild level"],
  cost:["Brakuje surowców.","Insufficient resources."],
  changed:["Stan miasta się zmienił. Sprawdź koszt ponownie.","The city changed. Review the cost again."],
  refresh:["Odśwież miasto, aby sprawdzić stan prac.","Refresh the city to check progress."],
  failed:["Nie udało się rozpocząć prac.","Could not start work."],
};
function CrewLabel({count}:{count:number}){
  const tr=useTranslation();
  return <small className="build-required" title={tr("Required builders")+" · "+count}>
    <CrewIcon size={17}/>{count}
  </small>;
}

export function PlotPanel({openBuilding,openWall,buildingMode,anchorRect,view,snapshot,close,filterBy,refresh,mobile,sandbox}:{openBuilding:(b:BuildingWithNpcs)=>void;openWall:()=>void;buildingMode:boolean;anchorRect?:DOMRect|null;sandbox:BuildSandbox;mobile:boolean;view:PlotView;snapshot:CitySnapshot;close:()=>void;filterBy:(v:string)=>void;refresh:()=>Promise<boolean>}){
  const {land,selected,filter,choose}=view;
  const [confirm,setConfirm]=useState(""), [busy,setBusy]=useState(false),[error,setError]=useState("");
  const p=plots.find(p=>p.id===selected),level=p?plotLevel(p,land):0;
  const jobs=plotProjects(land);
  const cap=constructionCapacity(snapshot.city,snapshot.buildings,land);
  const tr=useTranslation();
  const pl=tr.language==="pl";
  const {design,setDesign}=view;
  const buildingNew=p?.original==="empty" && !level && !jobs.some(job=>job.id===p.id);
  const chosen=buildingNew?design:"house";
  const spec=designs[design];
  const variants=variantsFor(design);
  const variant=buildingNew?(view.variant??variants[0]):undefined;
  const farm=p && designs[designAt(land,p.id)].food;
  const post=snapshot.farms?.find(f=>f.id==="farm-"+selected);
  const output=post?calculateDailyRates([post],0,0,0,snapshot.dailyRates.effectiveMorale).food:0;
  const yard=snapshot.buildings.find(unbuiltYard);
  const canYard=yard&&!snapshot.mapSettings.concealedBuildings.includes(yard.id);
  const plan=p&&planPlot(p,land,snapshot.city,snapshot.buildings,chosen);
  const quest=chosen==="yard" && yard?.upgradeQuest && yard.upgradeQuest.status!=="completed"?yard.upgradeQuest:null;
  const quote=plan&&p?JSON.stringify({id:p.id,design:chosen,variant,target:plan.target,due:plan.due,gold:plan.gold,materials:plan.materials}):"";
  const project=jobs.find(job=>job.id===selected);
  function sandboxAction(action:()=>void){
    action();close();
  }
  const options=useMemo(()=>{
    if(!mobile)return [];
    const grid=lotGrid(snapshot.buildings,land,design);
    if(filter==="empty")return grid.free.map(site=>plotById.get(site.id)!);
    return plots.filter(site=>grid.sites.has(site.id));
  },[mobile,snapshot.buildings,land,design,filter]);
  const kindOf=(s:typeof plots[number])=>designs[designAt(land,s.id)].food?"production":place(plotLevel(s,land));
  const action=chosen==="yard"?(pl?"Wybuduj stocznię":"Build barge yard"):designs[chosen].food?(pl?"Załóż farmę":"Build farm"):
    level<0?(pl?"Wyburz ruiny":"Demolish ruins"):level===0?(pl?"Wybuduj dom":"Build house"):(pl?"Rozbuduj dom":"Upgrade house");
  function pick(next:Design,variant?:string){setDesign(next,variant);filterBy("empty");setConfirm("");setError("")}
  const notice=(key:string)=>(notices[key]??notices.failed)[pl?0:1];
  async function submit(){
    if(!quote||busy)return;
    if(sandbox.active){
      if(p && plan?.blocked!=="changed")sandboxAction(()=>sandbox.change(p.id,chosen,false,variant));
      return;
    }
    if(confirm!==quote){setConfirm(quote);return}
    setBusy(true);setError("");
    try{
      const response=await fetch("/api/plots",{method:"POST",headers:{"Content-Type":"application/json"},body:quote});
      if(!response.ok)setError((await response.json()).error);
      if(!await refresh())setError("refresh");
      else if(response.ok)close();
    }catch{setError("failed")}finally{setBusy(false);setConfirm("")}
  }
  const submitButtons=plan&&<>
        <button className="plot-start" disabled={(sandbox.active?plan.blocked==="changed":!!plan.blocked||!!quest)||busy} onClick={submit}>
          {busy?"…":confirm===quote?(pl?"Potwierdź i zapłać":"Confirm and pay"):action}
          {!sandbox.active&&<CrewLabel count={plan.required}/>}
        </button>
        {confirm===quote&&!busy&&<button className="plot-cancel" onClick={()=>setConfirm("")}>{pl?"Anuluj":"Cancel"}</button>}
  </>;
  const extraActions=p&&<>
      {sandbox.active&&land.levels[p.id]!==undefined&&<button className="plot-cancel" onClick={()=>sandboxAction(()=>sandbox.change(p.id,"house",true))}>
        {p.original==="ruin"?(pl?"Przywróć ruiny":"Restore ruins"):p.original==="empty"?(pl?"Usuń budynek":"Remove building"):(pl?"Przywróć dom":"Restore house")}
      </button>}
      {error&&<p role="alert">{notice(error)}</p>}
  </>;
  if(p&&!buildingNew&&(level!==0||project)){
    const ruin=level<0;
    return <BuildingPopup anchorRect={anchorRect} onClose={close}
      title={farm?(pl?"Farma ":"Farm ")+p.id:ruin?(pl?"Ruiny":"Ruins"):houseName(p.id,land,pl)}
      subtitle={project?(ruin?(pl?"Trwa rozbiórka":"Demolition in progress"):tr("Under Construction")):ruin?(pl?districts[p.zone]:p.zone):tr("Level "+roman[level])}>
      <div className="lot-details" style={{flex:1,overflowY:"auto",padding:14}}>
        {farm?<><p style={{display:"flex",alignItems:"center",gap:5}}><ResourceIcon resource="food"/> {pl?"Żywność na dzień":"Daily food"} +{Number(output.toFixed(1)).toLocaleString(pl?"pl":"en")}</p>
          {post&&!sandbox.active&&<WorkerSection key={post.id+":"+post.workers} building={post}
            stats={workplaceBlueprint(post.id)[post.level]} freeWorkers={snapshot.dailyRates.freePopulation}
            lockReason={snapshot.city.locked?tr("Locked"):null}/>}</>:ruin&&!buildingMode?<p>{pl?"Pozostałości dawnej zabudowy Leilon.":"Remains of an old building in Leilon."}</p>:ruin?<p>{pl?"Po rozbiórce teren będzie dostępny pod zabudowę.":"Demolition frees this land for construction."}</p>
          :level>0&&<HouseInfo capacity={beds(p,land)}/>}
        {project?<p>{pl?"Ukończenie":"Completion"} · {formatHarptosDate(project.due)}</p>:buildingMode&&plan&&<>
          {!ruin&&!farm&&<Section title={(pl?"Po rozbudowie":"After upgrade")+" · "+roman[plan.target]}>
            {pl?"Miejsca mieszkalne":"Housing capacity"} · {beds(p,land)} → <strong>{beds(p,land,plan.target)}</strong>
          </Section>}
          {!sandbox.active&&<Section title={farm?(pl?"Farma ":"Farm ")+p.id:ruin?(pl?"Koszt rozbiórki":"Demolition cost"):tr("Upgrade Cost")}>
            <UpgradePrice cost={plan} days={plan.days}/>
            {plan.blocked&&<p>{notice(plan.blocked)} {plan.blocked==="guild"&&roman[plan.target]}</p>}
          </Section>}
          {!ruin&&<p>{pl?"Nowe miejsca":"New housing spaces"} +{beds(p,land,plan.target)-beds(p,land)}</p>}
          {submitButtons}
        </>}
        {buildingMode&&!project&&!plan&&<p>{pl?"Brak dostępnej rozbudowy.":"No upgrades available."}</p>}
        {buildingMode&&extraActions}
      </div>
    </BuildingPopup>;
  }
  if(filter==="all"&&!selected)return <BuildCatalogue capacity={cap} pl={pl} yard={!!canYard} pick={pick} close={close}
    manage={mobile?()=>filterBy("manage"):undefined}
    free={sandbox.active}/>;
  return <aside className="plot-panel" aria-label={pl?"Tryb budowy":"Build mode"}>
    <header>
      <strong>{filter==="empty"?designName(design,pl):pl?"Działki":"Plots"}</strong>
      <button onClick={()=>filterBy("all")}>{filter==="empty"?(pl?"Zmień":"Change"):(pl?"Katalog":"Catalogue")}</button>
      <button onClick={close} aria-label={pl?"Zamknij":"Close"}><X size={16}/></button>
    </header>
    {filter==="empty"&&<small>{spec.size.join(" × ")}{design==="yard" && (pl?" · Tylko na Nabrzeżu":" · Waterfront only")}
      {view.variant&&<> · {pl?"Wariant":"Variant"} {variants.indexOf(view.variant)+1} / {variants.length}</>}
    </small>}
    {!sandbox.active&&<small>{constructionSummary(cap,pl)}</small>}
    {jobs.map(project=><button key={project.id} className="plot-status" onClick={()=>{filterBy("manage");choose(project.id)}}>
      <Clock3 size={15}/>{pl?"Działka":"Plot"} {project.id} · {formatHarptosDate(project.due)}
    </button>)}
    {mobile&&<select aria-label={pl?"Wybierz działkę":"Select a plot"} value={selected} onChange={event=>{
      const id=event.target.value;
      if(id===PALISADE_PROJECT)return openWall();
      const building=snapshot.buildings.find(b=>b.id===id);
      if(building)openBuilding(building);else choose(id);
    }}>
      <option value="">{pl?"Wybierz działkę…":"Select a plot…"}</option>
      {filter==="manage"&&<optgroup label={pl?"Budynki":"Buildings"}>
        <option value={PALISADE_PROJECT}>{tr("Palisade")}</option>
        {snapshot.buildings.filter(b=>b.id!==PALISADE_PROJECT&&!unbuiltYard(b)&&!snapshot.mapSettings.hiddenBuildings.includes(b.id)&&!snapshot.mapSettings.concealedBuildings.includes(b.id)).map(b=>
          <option value={b.id} key={b.id}>{tr(b.name)}</option>)}
      </optgroup>}
      {(Object.keys(districts) as District[]).map(zone=>{
        const entries=options.filter(site=>site.zone===zone);
        return entries.length>0&&<optgroup key={zone} label={pl?districts[zone]:zone}>
          {entries.map(site=><option key={site.id} value={site.id}>
            {site.id} · {kindOf(site)==="production"?(pl?"Farma":"Farm"):plotLevel(site,land)>0?houseName(site.id,land,pl)+" "+roman[plotLevel(site,land)]:(pl?["Ruiny","Wolna"]:["Ruins","Free"])[plotLevel(site,land)+1]}
          </option>)}
        </optgroup>
      })}
    </select>}
    {!p?(spec.food>0?<p>{pl?"Farmy można budować tylko poza murami miasta.":"Farms can only be built outside the city walls."}</p>:!mobile&&<p>{pl?"Wskaż białe pole na mapie.":"Select a white cell on the map."}</p>):
    <section>
      <small>{pl?districts[p.zone]:p.zone}</small>
      {!buildingNew&&<h3>{farm||designs[chosen].food?(pl?"Farma":"Farm"):chosen==="yard"?(pl?"Stocznia":"Barge yard"):level<0?(pl?"Ruiny":"Ruins"):level===0?designName(chosen,pl):houseName(p.id,land,pl)+" "+roman[level]}</h3>}
      {!!farm&&level>0&&<div>{pl?"Żywność na dzień":"Daily food"} +{Number(output.toFixed(1))}</div>}
      {level>0&&!farm&&<div>{pl?"Miejsca":"Capacity"} · {beds(p,land)}</div>}
      {project?.id===p.id?<p>{level<0?(pl?"Trwa rozbiórka":"Demolition in progress"):(pl?"Trwa budowa":"Under construction")}</p>:
      farm?null:!plan?<p>{pl?"Najwyższy poziom":"Maximum level"}</p>:<>
        <p>{chosen==="yard"?(pl?"Unikalna budowla":"Unique building"):designs[chosen].food?(pl?"Przy pełnej obsadzie":"Fully staffed")+" +"+spec.food:level<0?(pl?"Po rozbiórce zostanie wolna działka.":"Clears the plot."):
          (pl?"Nowe miejsca":"New housing spaces")+" +"+(buildingNew?spec.beds:beds(p,land,plan.target)-beds(p,land))}</p>
        {sandbox.active?<button className="plot-start" disabled={plan.blocked==="changed"} onClick={submit}>{action}</button>:<>
        <div className="plot-cost"><GoldIcon/>{plan.gold}<MaterialsIcon/>{plan.materials}<DaysIcon/>{plan.days}</div>
        {!plan.blocked&&<p>{pl?"Ukończenie":"Completion"} · {formatHarptosDate(plan.due)}</p>}
        {plan.blocked&&<p>{notice(plan.blocked)} {plan.blocked==="guild"&&roman[Math.max(1,plan.target)]}</p>}
        {quest&&<p>{notice("quest")} · {tr(quest.title)}</p>}
        {submitButtons}
        </>}
      </>}
      {extraActions}
    </section>}
  </aside>
}

export function UpgradeAction({snapshot,id,refresh,close}:{snapshot:CitySnapshot;id:string;refresh:()=>Promise<boolean>;close:()=>void}){
  const pl=useTranslation().language==="pl";
  const [confirm,setConfirm]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const site=snapshot.buildings.find(b=>b.id===id);
  const plan=playerUpgrade(snapshot.city,snapshot.buildings,id,site?.upgradeQuest?.status==="completed");
  if(!plan)return null;
  const quote=JSON.stringify(plan.quote);
  const reason=error||plan.blocked;
  async function submit(){
    if(busy||plan?.blocked)return;
    if(confirm!==quote){setConfirm(quote);setError("");return}
    setBusy(true);
    try{
      const response=await fetch("/api/buildings/upgrade",{method:"POST",headers:{"Content-Type":"application/json"},body:quote});
      if(!response.ok)setError((await response.json()).error);
      if(!await refresh())setError("refresh");
      else if(response.ok)close();
    }catch{setError("failed")}finally{setBusy(false);setConfirm("")}
  }
  return <div className="lot-details">
    {reason&&reason!=="quest"&&reason!=="guild"&&<p role="status">{(notices[reason]??notices.failed)[pl?0:1]}</p>}
    {!plan.blocked&&<p>{pl?"Ukończenie":"Completion"} · {formatHarptosDate(plan.quote.due)}</p>}
    <button className="plot-start" disabled={!!plan.blocked||busy} onClick={submit}>
      {busy?"…":confirm===quote?(pl?"Potwierdź i zapłać":"Confirm and pay"):(pl?"Rozbuduj":"Upgrade")}
      <CrewLabel count={plan.quote.required}/>
    </button>
    {confirm===quote&&!busy&&<button onClick={()=>setConfirm("")}>{pl?"Anuluj":"Cancel"}</button>}
  </div>;
}
