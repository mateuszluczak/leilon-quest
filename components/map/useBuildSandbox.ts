import { useState } from "react";
import { completedUpgrade, nextBuildingLevel, type Level } from "@/lib/game-data";
import { awaitsPlacement, sitePosition } from "@/lib/city-grid";
import { strategicId,blockCapacity, lotGrid, plotBeds, plotById, plotLevel, readLand, type Design } from "@/lib/plots";
import type { CitySnapshot } from "@/lib/types";

// Only the map receives these immutable snapshots. No save endpoint or server-side bypass.
export function previewChange(source:CitySnapshot,id:string,design:Design="house",restore=false,variant?:string) {
  const land=readLand(source.city.plotState);
  const plot=plotById.get(id);
  let buildings=source.buildings;
  let hidden=source.mapSettings.hiddenBuildings;
  if (restore && plot) {
    delete land.levels[id];
    if(land.variants)delete land.variants[id];
    if(land.designs)delete land.designs[id];
  } else if (plot && !strategicId(design)) {
    const next=plotLevel(plot,land)+1;
    if(next>3)return source;
    if(next===1 && plot.original==="empty"){
      if(!lotGrid(buildings,land,design).free.some(s=>s.id===id))return source;
      (land.designs??={})[id]=design;
      if(variant)(land.variants??={})[id]=variant;
    }
    land.levels[id]=next;
  } else {
    const site=strategicId(design)?buildings.find(b=>b.id===strategicId(design)&&awaitsPlacement(b)):buildings.find(b=>b.id===id);
    if(!site)return source;
    const next=nextBuildingLevel(site.id,site.level as Level);
    if(!next)return source;
    const spot=strategicId(design)?lotGrid(buildings,land,design).free.find(s=>s.id===id):null;
    if(strategicId(design)&&!spot)return source;
    buildings=buildings.map(b=>b===site?{...b,...completedUpgrade(b.id,next),...(spot?sitePosition(b,spot.cell):{})}:b);
    hidden=hidden.filter(key=>key!==site.id);
  }
  const main=buildings.find(b=>b.id==="residential"&&!hidden.includes(b.id));
  const capacity=plotBeds(land)+(main?blockCapacity(main.level):0);
  return {...source,buildings,city:{...source.city,plotState:JSON.stringify(land)},
    mapSettings:{...source.mapSettings,hiddenBuildings:hidden},
    housing:{...source.housing,capacity,settlers:Math.max(0,source.housing.present-capacity)}};
}

export function useBuildSandbox(live:CitySnapshot,active:boolean){
  const [history,setHistory]=useState<CitySnapshot[]>(()=>{
    if(!active)return [];
    const land=readLand(live.city.plotState);
    delete land.project;
    delete land.otherProjects;
    return [{...live,city:{...live.city,plotState:JSON.stringify(land)}}];
  });
  function change(id:string,design:Design="house",restore=false,variant?:string){
    setHistory(stack=>{
      const previous=stack.at(-1);
      if(!previous)return stack;
      const next=previewChange(previous,id,design,restore,variant);
      return next===previous?stack:[...stack,next];
    });
  }
  return {map:history.at(-1)??live,active,change,steps:history.length-1,
    undo:()=>setHistory(stack=>stack.length>1?stack.slice(0,-1):stack),
    reset:()=>setHistory(stack=>stack.slice(0,1))};
}
export type BuildSandbox=ReturnType<typeof useBuildSandbox>;
