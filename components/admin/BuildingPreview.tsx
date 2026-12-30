"use client";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Town, Walls } from "../map/Town";
import { readLand } from "@/lib/plots";
import type { City } from "@/lib/schema";
import BuildingSpot from "../map/BuildingSpot";
import { AudioScene } from "@/lib/city-audio";
import { useTranslation } from "@/lib/i18n";
import type { BuildingWithNpcs } from "@/lib/types";
import { PALISADE_PROJECT } from "@/lib/gates";

const stages = ["ruined","building","level_1","level_2","level_3","level_4"] as const;
type Stage = typeof stages[number];

export default function BuildingPreview({buildings,sprites,close,city}:{
  city:City;
  buildings: BuildingWithNpcs[]; sprites:string[]; close:()=>void;
}) {
  const tr=useTranslation(), pl=tr.language==="pl";
  const sites=buildings.filter(b=>b.id!==PALISADE_PROJECT);
  const [target,select]=useState("");
  const [levels,setLevels]=useState<Record<string,Stage>>({});
  const [wall,setWall]=useState(city.palisadeLevel);
  const [night,setNight]=useState(false);
  const [snow,setSnow]=useState(false);
  const [zoom,setZoom]=useState(1);
  const [scene]=useState(()=>new AudioScene());
  const assets=useMemo(()=>new Set(sprites),[sprites]);
  const modal=useRef<HTMLDialogElement>(null);
  const viewport=useRef<HTMLDivElement>(null);
  const focus=sites.find(b=>b.id===target);
  const stage=(b:BuildingWithNpcs)=>levels[b.id]??(b.upgradeEndDate?"building":b.level);
  const active=focus?stage(focus):sites.every(b=>stage(b)===stage(sites[0]))?stage(sites[0]):null;
  useLayoutEffect(()=>{
    const dialog=modal.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  useLayoutEffect(()=>{
    const box=viewport.current!;
    const fit=()=>setZoom(Math.min(box.clientWidth/4096,box.clientHeight/2806));
    if(!focus) fit();
    const observer=new ResizeObserver(()=>{if(!focus)fit()});
    observer.observe(box);
    return ()=>observer.disconnect();
  },[focus]);
  useLayoutEffect(()=>{
    const box=viewport.current!;
    const x=focus?focus.mapX+focus.spriteSize/2:2048;
    const y=focus?focus.mapY+(focus.spriteHeight||focus.spriteSize)/2:1403;
    box.scrollTo(x*zoom-box.clientWidth/2,y*zoom-box.clientHeight/2);
  },[focus,zoom]);
  function pick(id:string){select(id);if(id)setZoom(1)}
  const btn="rounded border border-stone-600 bg-stone-800 px-3 py-2 hover:border-amber-400 aria-pressed:bg-amber-700";
  return <dialog ref={modal} onCancel={close} className="m-auto h-[96dvh] w-[97vw] max-w-none rounded-xl bg-stone-950 text-stone-100 backdrop:bg-black/80">
    <div className="flex h-full flex-col gap-2 p-3 text-sm">
      <div className="flex items-center justify-between gap-3">
        <h2>{pl?"Podgląd poziomów · Bez kosztów i zapisu zmian":"Level preview · No costs or saved changes"}</h2>
        <button className={btn} onClick={close}>{pl?"Zamknij":"Close"}</button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select className={btn} aria-label={tr("Building")} value={target} onChange={e=>pick(e.target.value)}>
          <option value="">{pl?"Wszystkie budynki":"All buildings"}</option>
          {sites.map(b=><option key={b.id} value={b.id}>{tr(b.name)}</option>)}
        </select>
        {stages.filter(s => s !== "level_4" || target === "residential").map((s,i)=><button key={s} data-stage={s} className={btn} aria-pressed={active===s}
          onClick={()=>{if(!target)setWall(s.startsWith("level_")?Math.min(3,Number(s.slice(-1))):0);setLevels(prev=>target?{...prev,[target]:s}:Object.fromEntries(sites.map(b=>[b.id,s])))}}>
          {(pl?["Ruiny","W budowie","I","II","III","IV"]:["Ruins","Construction","I","II","III","IV"])[i]}</button>)}
        <button className={btn} onClick={()=>{setLevels({});setWall(city.palisadeLevel);pick("")}}>{pl?"Przywróć stan miasta":"Reset preview"}</button>
        <button className={btn} aria-pressed={night} onClick={()=>setNight(!night)}>{pl?"Noc":"Night"}</button>
        <button className={btn} aria-pressed={snow} onClick={()=>setSnow(!snow)}>{pl?"Śnieg":"Snow"}</button>
        <label className="flex items-center gap-2"><input aria-label="Zoom" type="range" min=".05" max="2" step=".01" value={zoom} onChange={e=>setZoom(+e.target.value)}/>{Math.round(zoom*100)}%</label>
      </div>
      <div ref={viewport} className="min-h-0 flex-1 overflow-auto rounded bg-black">
        <div className="relative m-auto overflow-hidden" style={{width:4096*zoom,height:2806*zoom}}>
          <div className="relative origin-top-left isolate" style={{width:4096,height:2806,transform:`scale(${zoom})`}}>
            <div className="absolute inset-0 bg-cover" style={{backgroundImage:(snow?"url(/sprites/terrain-snow.webp),":"")+"url(/sprites/map-background.webp)",filter:night?"brightness(.32) saturate(.65)":undefined}}/>
            <Walls level={wall} night={night}/>
            <Town land={readLand(city.plotState)} winter={snow} night={night}/>
            {sites.map(b=>{
              const s=stage(b);
              return <BuildingSpot key={b.id} building={{...b,level:s==="building"?"ruined":s,upgradeEndDate:s==="building"?"preview":null}}
                scene={scene} assets={assets} isSelected={false} onHighlight={()=>{}} onClick={()=>pick(b.id)}
                nightMode={night} snow={snow} animated={false} detailed={false}/>;
            })}
          </div>
        </div>
      </div>
    </div>
  </dialog>
}
