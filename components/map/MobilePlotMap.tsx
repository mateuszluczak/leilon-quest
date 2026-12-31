"use client";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { buildingDistrict, districts, halfHeight, halfWidth, lotCells, awaitsPlacement, sitePosition, type Cell, type District } from "@/lib/city-grid";
import { spriteFallbacks } from "@/lib/building-sprites";
import { numerals, tierOf } from "@/lib/guild";
import { PALISADE_PROJECT } from "@/lib/gates";
import { strategicId,designAt, designs, farmSizes, lotGrid, plotById, plotLevel, plotProjects } from "@/lib/plots";
import type { BuildingWithNpcs, CitySnapshot } from "@/lib/types";
import type { PlotView } from "./Plots";
import { designName } from "./design-name";
import { lotArt, variantsFor, yardDepth } from "./lot-art";
import { Town, Walls } from "./Town";
import SettlersCamp from "./SettlersCamp";

const diamond=({x,y}:Cell)=>`M${x} ${y-halfHeight}l${halfWidth} ${halfHeight} -${halfWidth} ${halfHeight} -${halfWidth} -${halfHeight}Z`;
type Point={x:number;y:number};
function nearest<T extends Point>(points:T[],p:Point){
  return points.reduce<T|undefined>((best,q)=>!best || Math.hypot(q.x-p.x,q.y-p.y)<Math.hypot(best.x-p.x,best.y-p.y)?q:best,undefined);
}
function centre(cells:Cell[]){
  const a=cells[0],b=cells[cells.length-1];
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2};
}
const scales=[.19,.32,.5,.75];

export default function MobilePlotMap({view,snapshot,assets,select,openBuilding,openWall}:{
  view:PlotView;snapshot:CitySnapshot;assets:Set<string>;select:(id:string)=>void;
  openBuilding:(b:BuildingWithNpcs)=>void;openWall:()=>void;
}){
  const tr=useTranslation(),pl=tr.language==="pl";
  const {land,design,selected,filter,variant}=view;
  const placing=filter==="empty";
  const {buildings,mapSettings,city}=snapshot;
  const grid=useMemo(()=>lotGrid(buildings,land,design),[buildings,land,design]);
  const landmarks=buildings.filter(b=>b.id!==PALISADE_PROJECT && !awaitsPlacement(b) && grid.sites.has(b.id)
    && !mapSettings.hiddenBuildings.includes(b.id) && !mapSettings.concealedBuildings.includes(b.id))
    .map(b=>({...centre(grid.sites.get(b.id)!),b,name:tr(b.id==="residential"?"Large house":b.name)}));
  const jobs=plotProjects(land);
  const existing=Array.from(grid.sites).flatMap(([id,cells])=>{
    const p=plotById.get(id), landmark=landmarks.find(l=>l.b.id===id);
    if(!p&&!landmark)return [];
    const level=p?plotLevel(p,land):0;
    const label=landmark?.name??(level<0?(pl?"Ruiny":"Ruins"):designName(designAt(land,id),pl));
    const designKey=designAt(land,id);
    const tier=landmark?tierOf(landmark.b.level):designKey in farmSizes?tierOf(farmSizes[designKey as keyof typeof farmSizes]):level;
    const working=jobs.some(job=>job.id===id)||landmark?.b.upgradeEndDate;
    return [{id,...centre(cells),zone:p?.zone??buildingDistrict(id,cells),building:landmark?.b,
      label:label+(working?" · "+tr("Under Construction"):tier>0?" · "+numerals[tier]:"")}];
  });
  const available=useMemo(()=>grid.free.map(s=>({...s.cell,id:s.id,zone:s.zone})),[grid]);
  const choices=placing?available:existing;
  const zones=(Object.keys(districts) as District[]).filter(z=>choices.some(c=>c.zone===z));
  const [district,setDistrict]=useState<District>("Town Centre");
  const zone=zones.includes(district)?district:zones[0];
  const zoneName=(z:District)=>pl?districts[z]:z;
  const [zoom,setZoom]=useState(1);
  const scale=scales[zoom];
  const scroll=useRef<HTMLDivElement>(null);
  const [focused,focus]=useState("");
  const id=placing?selected:focused;
  const placement=placing?available.find(c=>c.id===id):undefined;
  const current=placing?placement:existing.find(c=>c.id===id);
  const local=choices.filter(c=>c.zone===zone);
  const active=placing?undefined:existing.find(c=>c.id===focused);
  const landmark=current && nearest(landmarks.filter(l=>l.b.id!==id),current);
  const pending=useRef<Point|null>(null);
  const pan=(point:Point)=>{
    const el=scroll.current;
    if(el)el.scrollTo(point.x*scale-el.clientWidth/2,point.y*scale-el.clientHeight/2);
  };
  const middle=local.length?nearest(local,centreOfArea(local)):undefined;
  useLayoutEffect(()=>{
    const point=pending.current??current??middle;
    if(point)pan(point);
    pending.current=null;
  },[zone,scale,design,placing]);
  function changeZoom(next:number){
    const el=scroll.current;
    if(el)pending.current=current??{x:(el.scrollLeft+el.clientWidth/2)/scale,y:(el.scrollTop+el.clientHeight/2)/scale};
    setZoom(next);
  }
  function pick(point:Point & {id:string;zone:District},move=false){
    setDistrict(point.zone);
    if(placing)select(point.id);else focus(point.id);
    if(move)pan(point);
  }
  const yard=buildings.find(b=>b.id===strategicId(design)&&awaitsPlacement(b));
  const ghost=placement?(strategicId(design)?(yard?[{
    left:sitePosition(yard,placement).mapX-placement.x,top:sitePosition(yard,placement).mapY-placement.y,
    width:yard.spriteSize,height:yard.spriteHeight||yard.spriteSize,
    sprite:"/sprites/buildings/"+yard.id+"-level_1.png",depth:yardDepth(yard.spriteHeight||yard.spriteSize)+sitePosition(yard,placement).mapY-placement.y,
  }]:[]):lotArt(placement.id,design,1,false,variant??variantsFor(design)[0])):[];
  const targets=useMemo(()=>placing?grid.targets.map(t=>({...t.cell,id:t.id})):[],[placing,grid]);
  const path=useMemo(()=>targets.map(diamond).join(" "),[targets]);
  if(!choices.length&&placing)return <p role="status">{pl?"Brak miejsca na ten budynek. Wybierz inny rozmiar lub usuń ruiny.":"No room for this building. Try another size or clear ruins."}</p>;
  return <div className="mobile-sites">
    <div className="site-tools">
      <select aria-label={pl?"Dzielnica":"District"} value={zone} onChange={e=>{
        const site = existing.find(c=>c.id===e.target.value);
        if(site){pick(site,true);return}
        setDistrict(e.target.value as District);focus("");select("");
      }}>
        {zones.map(z=><option key={z} value={z}>{zoneName(z)}</option>)}
        {!placing&&<optgroup label={pl?"Przejdź do budynku":"Find a building"}>
          {existing.filter(s=>s.building).map(s=><option key={s.id} value={s.id}>{s.label}</option>)}
        </optgroup>}
      </select>
      <button disabled={!zoom} aria-label={pl?"Oddal":"Zoom out"} onClick={()=>changeZoom(zoom-1)}><Minus size={17}/></button>
      <button disabled={zoom===scales.length-1} aria-label={pl?"Przybliż":"Zoom in"} onClick={()=>changeZoom(zoom+1)}><Plus size={17}/></button>
    </div>
    <div ref={scroll} className="site-scroll">
      <div style={{width:4096*scale,height:2806*scale,overflow:"hidden"}}>
        <div className="site-world" style={{transform:"scale("+scale+")"}} onClick={e=>{
          const rect=e.currentTarget.getBoundingClientRect();
          const point={x:(e.clientX-rect.left)/scale,y:(e.clientY-rect.top)/scale};
          if(placing){
            const target=nearest(targets,point);
            if(!target||Math.hypot(target.x-point.x,target.y-point.y)*scale>18)return;
            const site=choices.find(c=>c.id===target.id);
            if(site)pick(site);
          }else{
            const site=nearest(existing,point);
            if(site&&Math.hypot(site.x-point.x,site.y-point.y)*scale<38)pick(site);
          }
        }}>
          <Walls level={city.palisadeLevel}/>
          <Town land={land} winter={false} night={false}/>
          {landmarks.map(({b})=>{
            const height=b.spriteHeight||b.spriteSize;
            const src=spriteFallbacks(b.id,b.level,!!b.upgradeEndDate).find(url=>assets.has(url));
            return <div key={b.id} className="absolute" style={{left:b.mapX,top:b.mapY,width:b.spriteSize,height,zIndex:Math.round(b.mapY+(b.id==="barge_yard"?yardDepth(height):height*(b.id==="fishery"?.41:.88)))}}>
              {b.id==="settlers_camp"?<SettlersCamp settlers={snapshot.housing.settlers} night={false} snow={false}/>:src&&<img src={src} alt="" draggable={false}/>}
            </div>;
          })}
          {current&&ghost.map((piece,i)=><img key={i} alt="" draggable={false} src={piece.sprite} className="absolute" style={{left:current.x+piece.left,top:current.y+piece.top,width:piece.width,height:piece.height,zIndex:Math.round(current.y+piece.depth)}}/>)}
          <svg width="4096" height="2806" className="absolute inset-0" style={{zIndex:placing?1:5000}} aria-hidden>
            {placing?<path d={path} fill="#fff" fillOpacity=".24" stroke="white" strokeOpacity=".65"/>:
              existing.map(c=><circle key={c.id} cx={c.x} cy={c.y} r={5/scale} fill="#fbe8b6" stroke="#432615" strokeWidth={2/scale}/>)}
            {current&&<path d={(placement?lotCells(placement,designs[design].size):grid.sites.get(id)!).map(diamond).join(" ")} fill="#ffc652" fillOpacity=".32" stroke="#ffedac" strokeWidth={1/scale}/>}
          </svg>
          {current&&<span className="site-marker" style={{left:current.x,top:current.y,transform:"translate(-50%,-100%) scale("+1/scale+")"}}>▼</span>}
        </div>
      </div>
    </div>
    <div className="site-tools">
      {[-1,1].map(dir=><button key={dir} aria-label={dir<0?(pl?"Poprzednie miejsce":"Previous site"):(pl?"Następne miejsce":"Next site")}
        style={{order:dir}} onClick={()=>{
          const index=local.findIndex(c=>c.id===id);
          const next=index<0?middle:local[(index+dir+local.length)%local.length];
          if(next)pick(next,true);
        }}>{dir<0?<ChevronLeft size={17}/>:<ChevronRight size={17}/>}</button>)}
      <div aria-live="polite">{current?<><strong>{active?.label??zoneName(current.zone)}</strong>
        {landmark&&<small>{pl?"W pobliżu":"Nearby"} · {landmark.name}</small>}</>:
        placing?(pl?"Dotknij białego pola na mapie":"Tap a white cell on the map"):(pl?"Wybierz budynek na mapie":"Select a building on the map")}</div>
    </div>
    {!placing&&<>
      {active&&<button className="plot-start" onClick={()=>active.building?openBuilding(active.building):select(active.id)}>{pl?"Pokaż szczegóły":"View details"}</button>}
      <button className="site-wall" onClick={openWall}>{tr("Palisade")}</button>
    </>}
  </div>;
}

function centreOfArea(points:Point[]){
  return {x:points.reduce((s,p)=>s+p.x,0)/points.length,y:points.reduce((s,p)=>s+p.y,0)/points.length};
}
