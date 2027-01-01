"use client";
import { ResourceIcon, CrewIcon, GoldIcon, MaterialsIcon, DaysIcon } from "@/components/hud/CityIcons";
import { numerals as roman, tierOf } from "@/lib/guild";
import {canDemolish,cancellation,cancelWarning} from "@/lib/project-actions";
import { playerUpgrade } from "@/lib/player-upgrade";
import { rebuildNames,strategicId,checkConstruction,demolition,plotProjects, readLand, limitMessage, constructionCapacity } from "@/lib/plots";
import { WorkerSection, BuildingPopup, HouseInfo, UpgradePrice, Section } from "./BuildingModal";
import {DemolitionSummary} from "./DemolitionSummary";
import type {DemolitionPreview} from "@/lib/demolition-preview";
import { useState, useMemo } from "react";
import { lotArt, variantsFor, yardDepth } from "./lot-art";
import { designName, houseName } from "./design-name";
import { BuildCatalogue, BuildTabs } from "./BuildCatalogue";
import { buildingDistrict, districts, awaitsPlacement, sitePosition, halfWidth, halfHeight, lotCells, type Cell } from "@/lib/city-grid";
import type { BuildSandbox } from "./useBuildSandbox";
import MobilePlotMap from "./MobilePlotMap";
import { calculateDailyRates } from "@/lib/resources";
import { workplaceBlueprint, producesResources } from "@/lib/game-data";
import { Wheat, Anvil, Landmark, Hammer, House, LandPlot, X, Clock3 } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { formatHarptosDate } from "@/lib/harptos";
import { beds, farmSizes, designs, designAt, lotGrid, type Design, mapRatio as r, planPlot, plotLevel, plotById, plots, type Land } from "@/lib/plots";
import type { BuildingWithNpcs, CitySnapshot } from "@/lib/types";


export type PlotView={ directory?:{current:{query:string;top:number}}; sandbox?:boolean; inspectLot?:(id:string,rect:DOMRect)=>void; design:Design;variant?:string;setDesign:(d:Design,variant?:string)=>void; land:Land; open:boolean; selected:string; filter:string; choose:(id:string)=>void };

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
  const yard=buildings.find(b=>b.id===strategicId(design)&&awaitsPlacement(b));
  const [hover,setHover]=useState("");
  const showFree=filter==="empty" && (!strategicId(design)||!!yard);
  const preview=free.find(s=>s.id===hover)??free.find(s=>s.id===selected);
  const path=(c:Cell)=>"M"+c.x+" "+(c.y-halfHeight)+"l26 14-26 14-26-14Z";
  const yardTop=yard && preview ? sitePosition(yard,preview.cell).mapY-preview.cell.y : 0;
  const ghost=preview && (strategicId(design) ? yard?
    [{width:yard.spriteSize,height:yard.spriteHeight||yard.spriteSize,sprite:"/sprites/buildings/"+yard.id+"-level_1.png",left:sitePosition(yard,preview.cell).mapX-preview.cell.x,top:yardTop,depth:yardTop+yardDepth(yard.spriteHeight||yard.spriteSize)}]:[]:
    lotArt(preview.id,design,1,false,view.variant??variantsFor(design)[0]));
  const paths=useMemo(()=>targets.map(({id,cell})=><path key={cell.i+","+cell.j} d={path(cell)} className="plot-free" data-plot={id}
        onPointerEnter={()=>setHover(id)} onPointerLeave={()=>setHover("")} onClick={()=>choose(id)}/>),[targets,choose]);
  return <>
    {/* Keep only the interactive grid above the city. Each preview piece
        shares the stacking context and ground anchor of its finished sprite. */}
    {showFree && preview && ghost?.map((piece,i)=>
      <img key={i} alt="" draggable={false} src={piece.sprite}
        className="absolute pointer-events-none object-contain object-left-top"
        style={{left:preview.cell.x+piece.left,top:preview.cell.y+piece.top,
          width:piece.width,height:piece.height,zIndex:Math.round(preview.cell.y+piece.depth)}}/>
    )}
    <div className="plot-targets">
    {showFree && <svg aria-hidden className="absolute inset-0" width="4096" height="2806">
      <path d={fragments.map(path).join(" ")} fill="#fff" fillOpacity=".03" stroke="#fff" strokeOpacity=".15" pointerEvents="none"/>
      {paths}
      {preview && ghost && <g pointerEvents="none">
        <path d={lotCells(preview.cell,designs[design].size).map(path).join(" ")} stroke="#fff" strokeWidth="2" fill="#fff" fillOpacity=".09"/>
      </g>}
    </svg>}
    {Array.from(grid,([key,cells])=>{
    const p=plots.find(p=>p.id===key),building=buildings.find(b=>b.id===key);
    if(building && hidden.includes(key))return null;
    const designKey=p && designAt(land,key);
    const farm=designKey && designKey in farmSizes;
    const level=p?plotLevel(p,land):0,kind=building?category(building,concealed):farm?"production":place(level);
    if(filter==="empty" && design!=="house")return null;
    if(filter!=="all" && filter!==kind)return null;
    const working=plotProjects(land).some(job=>job.id===key);
    const Icon=farm?Wheat:kind==="house"?House:kind==="production"?Anvil:building?Landmark:working?Hammer:level<0?Ruins:level?House:LandPlot;
    const tier=building ? tierOf(building.level)
      : farm && level>0 ? tierOf(farmSizes[designKey as keyof typeof farmSizes]) : level;
    const badge=concealed.includes(key) ? "" : roman[tier] ?? "";
    const district=p?.zone??buildingDistrict(key,cells);
    const title=(pl?districts[district]:district)+" · "+(p?(pl?"Działka ":"Plot ")+key:
      (concealed.includes(key)?"???":tr(building?.name))+" · "+cells.length+" "+(pl?(cells.length===1?"pole":cells.length<5?"pola":"pól"):(cells.length===1?"cell":"cells")));
    const cols=new Set(cells.map(c=>c.i)).size,rows=cells.length/cols;
    const x=cells.reduce((sum,c)=>sum+c.x,0)/cells.length;
    const y=cells.reduce((sum,c)=>sum+c.y,0)/cells.length;
    const label=badge ? title+" · "+tr("Level "+badge) : title;
    return <button className="plot-target" key={key} type="button" aria-label={label}
      data-plot={key} data-kind={working?"work":kind} aria-pressed={selected===key}
      style={{left:x-halfWidth,top:y-halfHeight,width:2*halfWidth,height:2*halfHeight}}
      onClick={e=>building?inspect(building,e.currentTarget.getBoundingClientRect()):view.inspectLot?.(key,e.currentTarget.getBoundingClientRect())}>
      <span className="plot-parcel" style={{width:cols*halfWidth,height:rows*halfWidth,
        transform:"translate(-50%,-50%) matrix(1,"+halfHeight/halfWidth+",-1,"+halfHeight/halfWidth+",0,0)"}}/>
      <span className="plot-pin" data-counter-scale="" style={{transform:"translate(-50%,-50%) scale(var(--inverse-zoom,"+1/scale+"))"}}>
        <Icon size={15}/>{badge}<span className="parcel-hint" aria-hidden>{label}</span>
      </span>
    </button>;
  })}</div>
  </>
}

const notices: Record<string,[string,string]>={
  quest:["Najpierw ukończ wymagane zadanie.","Complete the required quest first."],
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

export function BuildShortcut({enter, ruin=false,working=false}:{enter:()=>void;ruin?:boolean;working?:boolean}){
  const pl=useTranslation().language==="pl";
  return <button type="button" className="build-shortcut" onClick={enter}>
    <Hammer size={15}/>{working?(pl?"Zarządzaj pracami":"Manage work"):ruin?(pl?"Przejdź do rozbiórki":"Review demolition"):(pl?"Rozbuduj":"Upgrade")}
  </button>;
}

export function PlotPanel({assets,enter,openBuilding,openWall,buildingMode,anchorRect,view,snapshot,close,filterBy,refresh,mobile,sandbox}:{assets:Set<string>;enter:()=>void;openBuilding:(b:BuildingWithNpcs)=>void;openWall:()=>void;buildingMode:boolean;anchorRect?:DOMRect|null;sandbox:BuildSandbox;mobile:boolean;view:PlotView;snapshot:CitySnapshot;close:()=>void;filterBy:(v:string)=>void;refresh:()=>Promise<boolean>}){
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
  const yard=snapshot.buildings.find(b=>b.id===strategicId(chosen)&&awaitsPlacement(b));
  const canYard=snapshot.buildings.some(b=>b.id==="barge_yard"&&awaitsPlacement(b))&&!snapshot.mapSettings.concealedBuildings.includes("barge_yard");
  const plan=p&&planPlot(p,land,snapshot.city,snapshot.buildings,chosen);
  const quest=yard?.upgradeQuest && yard.upgradeQuest.status!=="completed"?yard.upgradeQuest:null;
  const quote=plan&&p?JSON.stringify({id:p.id,design:chosen,variant,target:plan.target,due:plan.due,gold:plan.gold,materials:plan.materials}):"";
  const project=jobs.find(job=>job.id===selected);
  function sandboxAction(action:()=>void){
    action();close();
  }
  const action=chosen in rebuildNames?(pl?"Odbuduj":"Rebuild"):chosen==="yard"?(pl?"Wybuduj stocznię":"Build barge yard"):designs[chosen].food?(pl?"Załóż farmę":"Build farm"):
    level<0?(pl?"Wyburz ruiny":"Demolish ruins"):level===0?(pl?"Wybuduj dom":"Build house"):(pl?"Rozbuduj dom":"Upgrade house");
  function pick(next:Design,variant?:string){setDesign(next,variant);filterBy("empty");setConfirm("");setError("")}
  const notice=(key:string)=>key==="busy"||key==="strategic"?limitMessage(key,cap,pl):(notices[key]??notices.failed)[pl?0:1];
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
      {error&&<p className="build-warning" role="alert">{notice(error)}</p>}
  </>;
  if(p&&!buildingNew&&(level!==0||project)){
    const ruin=level<0;
    return <BuildingPopup anchorRect={anchorRect} onClose={close}
      title={farm?designName(designAt(land,p.id),pl):ruin?(pl?"Ruiny":"Ruins"):houseName(p.id,land,pl)}
      subtitle={project?(project.target===0?(pl?"Trwa rozbiórka":"Demolition in progress"):tr("Under Construction")):ruin?(pl?districts[p.zone]:p.zone):tr("Level "+roman[level])}>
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
          {!sandbox.active&&<Section className="mt-5" title={farm?designName(designAt(land,p.id),pl):ruin?(pl?"Koszt rozbiórki":"Demolition cost"):tr("Upgrade Cost")}>
            <UpgradePrice cost={plan} days={plan.days}/>
            {plan.blocked&&<p className="build-warning">{notice(plan.blocked)} {plan.blocked==="guild"&&roman[plan.target]}</p>}
          </Section>}
          {submitButtons}
        </>}
        {!buildingMode&&<BuildShortcut enter={enter} ruin={!project&&(ruin||!!farm||!plan)} working={!!project}/>}
        {buildingMode&&!sandbox.active&&<ProjectActions shownReason={!project?plan?.blocked:null} snapshot={snapshot} id={"plot-"+p.id} refresh={refresh} close={close}/>}
        {buildingMode&&!project&&!plan&&<p>{pl?"Brak dostępnej rozbudowy.":"No upgrades available."}</p>}
        {buildingMode&&extraActions}
      </div>
    </BuildingPopup>;
  }
  if(filter==="all"&&!selected)return <BuildCatalogue snapshot={snapshot} capacity={cap} pl={pl} yard={!!canYard} pick={pick} close={close}
    manage={mobile?()=>filterBy("manage"):undefined}
    free={sandbox.active}/>;
  return <aside data-parchment className="plot-panel" aria-label={pl?"Tryb budowy":"Build mode"}>
    {mobile&&filter==="manage"?<BuildTabs pl={pl} managing switchTab={()=>filterBy("all")} close={close}/>:<header>
      <strong>{filter==="empty"?designName(design,pl):pl?"Zabudowa":"Buildings"}</strong>
      <button onClick={()=>filterBy("all")}>{filter==="empty"?(pl?"Zmień":"Change"):(pl?"Katalog":"Catalogue")}</button>
      <button onClick={close} aria-label={pl?"Zamknij":"Close"}><X size={16}/></button>
    </header>}
    {filter==="empty"&&<small>{spec.size.join(" × ")}{(design==="yard"||design==="fishery") && (pl?" · Tylko na Nabrzeżu":" · Waterfront only")}
      {view.variant&&<> · {pl?"Wariant":"Variant"} {variants.indexOf(view.variant)+1} / {variants.length}</>}
    </small>}
    {mobile&&!sandbox.active&&<div className="crew-line"><CrewIcon size={16}/>{pl?"Siła robocza":"Workforce"} <b>{cap.free.toLocaleString(pl?"pl":"en",{maximumFractionDigits:1})} / {cap.strength.toLocaleString(pl?"pl":"en",{maximumFractionDigits:1})}</b>
      <span>{pl?"Budowy":"Projects"} <b>{cap.running} / {cap.limit}</b></span></div>}
    {!mobile&&!sandbox.active&&<dl className="plot-capacity">
      <dt>{pl?"Dostępna siła robocza":"Available workforce"}</dt>
      <dd>{[cap.free,cap.strength].map(n=>n.toLocaleString(pl?"pl":"en",{maximumFractionDigits:1})).join(" / ")}</dd>
      <dt>{pl?"Budowy":"Projects"}</dt><dd>{cap.running} / {cap.limit}</dd>
      <dt>{pl?"W tym strategiczne":"Of which strategic"}</dt><dd>{cap.strategic} / {cap.strategicLimit}</dd>
    </dl>}
    {mobile&&<MobilePlotMap assets={assets} view={view} snapshot={snapshot} select={id=>{
      if(!busy){setConfirm("");setError("");choose(id)}
    }} openBuilding={openBuilding} openWall={openWall}/>}
    {!mobile&&jobs.map(project=>{
      const site=plotById.get(project.id);
      if(!site)return null;
      return <button key={project.id} className="plot-status" onClick={()=>{filterBy("manage");choose(project.id)}}>
        <Clock3 size={15}/>{(pl?"Działka ":"Plot ")+project.id} · {formatHarptosDate(project.due)}
      </button>;
    })}
    {!p?(filter==="empty"&&spec.food>0?<p>{pl?"Farmy można budować tylko poza murami miasta.":"Farms can only be built outside the city walls."}</p>:!mobile&&<p>{pl?"Wskaż białe pole na mapie.":"Select a white cell on the map."}</p>):
    <section>
      {!mobile&&<small>{pl?districts[p.zone]:p.zone}</small>}
      {!buildingNew&&<h3>{farm||designs[chosen].food?(pl?"Farma":"Farm"):chosen==="yard"?(pl?"Stocznia":"Barge yard"):level<0?(pl?"Ruiny":"Ruins"):level===0?designName(chosen,pl):houseName(p.id,land,pl)+" "+roman[level]}</h3>}
      {!!farm&&level>0&&<div>{pl?"Żywność na dzień":"Daily food"} +{Number(output.toFixed(1))}</div>}
      {level>0&&!farm&&<div>{pl?"Miejsca":"Capacity"} · {beds(p,land)}</div>}
      {project?.id===p.id?<p>{level<0?(pl?"Trwa rozbiórka":"Demolition in progress"):(pl?"Trwa budowa":"Under construction")}</p>:
      farm?null:!plan?<p>{pl?"Najwyższy poziom":"Maximum level"}</p>:<>
        <p>{strategicId(chosen)?(pl?"Budynek strategiczny":"Strategic building"):designs[chosen].food?(pl?"Przy pełnej obsadzie":"Fully staffed")+" +"+spec.food:level<0?(pl?"Po rozbiórce zostanie wolna działka.":"Clears the plot."):
          (pl?"Nowe miejsca":"New housing spaces")+" +"+(buildingNew?spec.beds:beds(p,land,plan.target)-beds(p,land))}</p>
        {sandbox.active?<button className="plot-start" disabled={plan.blocked==="changed"} onClick={submit}>{action}</button>:<>
        <div className="plot-cost"><GoldIcon/>{plan.gold}<MaterialsIcon/>{plan.materials}<DaysIcon/>{plan.days}</div>
        {plan.target===0 && plotLevel(p!,land)<0 && <p>{tr.language==="pl"?"Odzysk po rozbiórce: 10 materiałów":"Salvage on completion: 10 materials"}</p>}
        {!plan.blocked&&<p>{pl?"Ukończenie":"Completion"} · {formatHarptosDate(plan.due)}</p>}
        {plan.blocked&&<p className="build-warning">{notice(plan.blocked)} {plan.blocked==="guild"&&roman[Math.max(1,plan.target)]}</p>}
        {quest&&<p className="build-warning">{notice("quest")} · {tr(quest.title)}</p>}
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
  const reason=error||plan?.blocked;
  const actions=<ProjectActions shownReason={plan?reason:null} snapshot={snapshot} id={id} refresh={refresh} close={close}/>;
  if(!plan)return actions;
  const quote=JSON.stringify(plan.quote);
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
    {reason&&reason!=="quest"&&reason!=="guild"&&<p className="build-warning" role="status">{reason==="busy"||reason==="strategic"?limitMessage(reason,constructionCapacity(snapshot.city,snapshot.buildings,readLand(snapshot.city.plotState)),pl):(notices[reason]??notices.failed)[pl?0:1]}</p>}
    {!plan.blocked&&<p>{pl?"Ukończenie":"Completion"} · {formatHarptosDate(plan.quote.due)}</p>}
    <button className="plot-start" disabled={!!plan.blocked||busy} onClick={submit}>
      {busy?"…":confirm===quote?(pl?"Potwierdź i zapłać":"Confirm and pay"):(pl?"Rozbuduj":"Upgrade")}
      <CrewLabel count={plan.quote.required}/>
    </button>
    {confirm===quote&&!busy&&<button className="plot-cancel" onClick={()=>setConfirm("")}>{pl?"Anuluj":"Cancel"}</button>}
    {actions}
  </div>;
}

function ProjectActions({snapshot,id,refresh,close,shownReason}:Parameters<typeof UpgradeAction>[0] & {shownReason?:string|null}){
  const pl=useTranslation().language==="pl";
  const [confirm,setConfirm]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const {city,buildings}=snapshot;
  const land=readLand(city.plotState);
  const [preview,setPreview]=useState<{data:DemolitionPreview;snapshot:CitySnapshot}|null>(null);
  const refund=cancellation(city,buildings,id);
  const site=buildings.find(b=>b.id===id);
  const plot=id.startsWith("plot-")?plotById.get(id.slice(5)):undefined;
  const clear=plot?planPlot(plot,land,city,buildings,"house",true):null;
  if(!refund&&!clear&&(!site||!canDemolish(site)))return null;
  const cap=constructionCapacity(city,buildings,land);
  const blocked=city.locked?"locked":refund?null:clear?clear.blocked:
    checkConstruction(cap,2,id!=="residential")??(city.gold<demolition.gold?"cost":null);
  const body=clear&&!refund?{id:plot!.id,clearLevel:plotLevel(plot!,land),design:"house",target:0,due:clear.due,gold:clear.gold,materials:clear.materials}
    :{id,action:refund?"cancel":"demolish",expected:refund?JSON.stringify(refund):site?.level};
  const quote=JSON.stringify(body);
  const label=refund?(refund.clearing?(pl?"Przerwij rozbiórkę":"Stop demolition"):(pl?"Przerwij budowę":"Stop construction")):(pl?"Wyburz":"Demolish");
  async function submit(){
    if(busy||blocked)return;
    if(confirm!==quote||(!refund&&preview?.snapshot!==snapshot)){
      setError("");
      if(refund){setConfirm(quote);return}
      setBusy(true);
      try{
        const res=await fetch("/api/buildings/project?id="+encodeURIComponent(id));
        if(!res.ok){setError((await res.json()).error);return}
        setPreview({data:await res.json(),snapshot});
        setConfirm(quote);
      }catch{setError("refresh")}finally{setBusy(false)}
      return;
    }
    setBusy(true);
    try{
      const response=await fetch(clear&&!refund?"/api/plots":"/api/buildings/project",{method:"POST",headers:{"Content-Type":"application/json"},body:quote});
      if(!response.ok)setError((await response.json()).error);
      if(!await refresh())setError("refresh");
      else if(response.ok)close();
    }catch{setError("failed")}finally{setBusy(false);setConfirm("")}
  }
  const reason=error||(blocked===shownReason?null:blocked);
  const ready=confirm===quote&&(!!refund||preview?.snapshot===snapshot);
  return <div className="lot-details mt-4 border-t border-[#a68a5c70] pt-2">
    {confirm===quote&&refund&&<p className="build-warning">{cancelWarning(refund,pl)}</p>}
    {confirm===quote&&!refund&&preview?.snapshot===snapshot&&<>
      <DemolitionSummary preview={preview.data} snapshot={snapshot}/>
      {!plot&&<p>{pl?"Budynek wróci do katalogu. Możesz odbudować go w innym miejscu.":"The building will return to the catalogue for placement elsewhere."}</p>}
    </>}
    {reason&&<p className="build-warning">{reason==="busy"||reason==="strategic"?limitMessage(reason,cap,pl):(notices[reason]??notices.failed)[pl?0:1]}</p>}
    <button className="plot-cancel text-[#942c21]" disabled={busy||!!blocked} onClick={submit}>
      {busy?"…":ready?(pl?"Potwierdź":"Confirm"):label}
    </button>
    {ready&&<button className="plot-cancel" disabled={busy} onClick={()=>setConfirm("")}>{pl?"Anuluj":"Cancel"}</button>}
  </div>;
}
