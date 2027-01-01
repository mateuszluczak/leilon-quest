import { Windmill } from "./Windmill";
import FarmCrops, {type CropStage} from "./FarmCrops";
import { HouseLights } from "./HouseLights";
import { houseName } from "./design-name";
import { plotProjects } from "@/lib/plots";
import { MapNameplate } from "./BuildingSpot";
import { useRef } from "react";
import { quayMask } from "./quay";
import town from "./town-layout.json";
import walls from "./walls.json";
import ChimneySmoke from "./ChimneySmoke";
import { constructionSprite, constructionTone, lotArt } from "./lot-art";
import { designAt, mapRatio, plotLevel, placed, plotById, type Land } from "@/lib/plots";
import ConstructionDust from "./ConstructionDust";

function townDepth(key:string) {
  const site=town[key as keyof typeof town];
  return key==="13"?1570:key==="29"?1450:key==="14"?1820:site?.depth;
}

export function Walls({level,night=false}:{level:number;night?:boolean}) {
  const box=walls[String(level) as keyof typeof walls];
  if (!box) return null;
  return <div aria-hidden className="absolute pointer-events-none" data-wall-level={level}
    style={{...box,backgroundImage:"url(/sprites/palisade-"+level+".webp)",filter:night?"brightness(.32)":undefined}}>
    {/* Wall sprites have different crop origins. Keep the wicket fixed in map coordinates. */}
    <img alt="" draggable={false} src={level===3?"/sprites/souls-stone.webp":"/sprites/souls-wood.webp"}
      className="absolute" width={400} height={240}
      style={{left:3280-box.left,top:570-box.top}}/>
  </div>;
}

const variants = ["01","03","07","10","11","13"];
export function houseVariant(id:string){
  if(id.startsWith("P"))return Array.from(id).reduce((sum,ch)=>sum+ch.charCodeAt(0),0)%3;
  return variants.includes(id)?0:Number(id)%3;
}
export function Town({land,crops,storm=false,detailed=false,winter,night,animated=false,inspect,selected,pl,onHighlight}:{crops?:CropStage;storm?:boolean;detailed?:boolean;onHighlight?:(key:string|null)=>void;land:Land;winter:boolean;night:boolean;animated?:boolean;inspect?:(key:string,rect:DOMRect)=>void;selected?:string;pl?:boolean}){
  const down=useRef<{x:number;y:number}|null>(null);
  function target(key:string){
    const plot=plotById.get(key);
    if(!plot||!inspect)return null;
    const label=(plotLevel(plot,land)<0?(pl?"Ruiny":"Ruins"):designAt(land,key).startsWith("farm")?(pl?"Farma":"Farm"):houseName(key,land,!!pl))+" · "+key;
    return <button type="button" className="town-hit" aria-label={label} aria-pressed={selected===key}
      onMouseEnter={()=>onHighlight?.(key)} onMouseLeave={()=>onHighlight?.(null)}
      onFocus={e=>{if(e.currentTarget.matches(":focus-visible"))onHighlight?.(key)}} onBlur={()=>onHighlight?.(null)}
      data-plot={key} onPointerDown={e=>{down.current={x:e.clientX,y:e.clientY}}}
      onClick={e=>{
        if(e.detail&&down.current&&Math.hypot(e.clientX-down.current.x,e.clientY-down.current.y)>5)return;
        inspect(key,e.currentTarget.getBoundingClientRect());
      }}/>;
  }
  return <>
    {Object.entries(town).map(([key,{x,y,w,h,id}])=>{
      const site=plotById.get(key);
      if(land.levels[key]!==undefined || (site&&!plotLevel(site,land)) || plotProjects(land).some(job=>job.id===key && job.target>0))return null;
      const image="url(/sprites/town/"+id+".webp)";
      return <div key={key} data-town={key} className="absolute pointer-events-none"
        style={{left:x,top:y,width:w,height:h,zIndex:townDepth(key),clipPath:quayMask(key,x,y)}}>
        <div className="absolute inset-0" style={{backgroundSize:"100% 100%",
          backgroundImage:winter?"url(/sprites/town/snow-"+key+".webp),"+image:image,
          filter:night?"brightness(.3) saturate(.72)":undefined}}/>
        {detailed && site?.original==="house" && <ChimneySmoke sprite={String(id)} width={w} height={h} night={night} light={!animated}/>}
        {night && site?.original==="house" && <HouseLights asset={String(id)} flicker={animated}/>}
        {target(key)}</div>;
    })}
    {placed(land).filter((key,i,keys)=>keys.indexOf(key)===i).map(key=>{
      const p=plotById.get(key);
      if(!p)return null;
      const working=plotProjects(land).some(job=>job.id===p.id);
      if(!working && !land.levels[p.id])return null;
      const level=plotLevel(p,land);
      const filter=[working && constructionTone,night && "brightness(.3)"].filter(Boolean).join(" ")||undefined;
      if(p.original==="empty"){
        const x=(p.x+p.w/2)*mapRatio,y=(p.y+p.h/2)*mapRatio;
        return lotArt(key,designAt(land,key),level,working,plotProjects(land).find(job=>job.id===key)?.variant??land.variants?.[key]).map(({left,top,width,height,sprite,depth},i)=>{
          const asset=sprite.split("/").pop()!.split(".")[0];
          return <div key={key+"-"+i} data-town={key} className="absolute pointer-events-none"
            style={{left:x+left,top:y+top,width,height,zIndex:Math.round(y+depth)}}>
            {animated && (asset==="71" || asset==="76")
              ? <Windmill asset={asset} storm={storm} night={night}/>
              : <div className="absolute inset-0" style={{backgroundImage:"url("+sprite+")",backgroundSize:"contain",backgroundRepeat:"no-repeat",filter}}/>}
            {crops && !working && level>0 && designAt(land,key).startsWith("farm") &&
              <FarmCrops asset={asset} animated={animated} stage={crops} storm={storm} night={night}/>}
            {detailed && !working && level>0 && i===0 && designAt(land,key).startsWith("house") &&
              <ChimneySmoke sprite={asset} width={width} height={height} night={night} light={!animated}/>}
            {night && !working && level>0 && i===0 && designAt(land,key).startsWith("house") &&
              <HouseLights asset={asset} flicker={animated}/>}
            {i===0&&target(key)}
            {working&&animated&&<ConstructionDust id="housing" night={night}/>}
          </div>;
        });
      }
      const width=Math.min(p.w*(p.original==="ruin" ? .85 : 1.04),110)*mapRatio;
      const base=(p.y+p.h*.92)*mapRatio;
      const height=width*(working ? .9 : level===3 ? 1.12 : 1);
      const variant=houseVariant(p.id);
      const sprite=working?constructionSprite:"/sprites/houses/"+variant+"-"+level+".webp";
      const left=(p.x+p.w/2)*mapRatio-width/2, top=base-height;
      return <div key={p.id} data-town={key} className={working?"absolute pointer-events-none":"plot-home pointer-events-none"}
        style={{width,height,left,top,clipPath:quayMask(p.id,left,top),zIndex:townDepth(key) ?? Math.round(base)}}>
        {level>=0&&target(key)}
        {level>=0 && <div className="plot-sprite" style={{backgroundImage:"url("+sprite+")",filter}}/>}
        {detailed && !working && level>0 && <ChimneySmoke sprite={variant+"-"+level} width={width} height={height} night={night} light={!animated}/>}
        {night && !working && level>0 && <HouseLights asset={variant+"-"+level} flicker={animated}/>}
        {working&&animated&&<ConstructionDust id="housing" night={night}/>}
      </div>
    })}
  </>;
}

export function TownNameplates({land,scale,pl,highlight}:{land:Land;scale:number;pl:boolean;highlight:string|null}){
  const keys=highlight?[highlight]:[];
  return Array.from(keys,key=>{
    const p=plotById.get(key);
    if(!p)return null;
    const level=plotLevel(p,land), working=plotProjects(land).some(job=>job.id===key);
    if(!level&&!working)return null;
    const farm=designAt(land,key).startsWith("farm");
    const name=level<0?(pl?"Ruiny":"Ruins"):farm?(pl?"Farma":"Farm"):houseName(key,land,!!pl);
    const original=town[key as keyof typeof town];
    const box=original&&land.levels[key]===undefined&&!working
      ? {mapX:original.x,mapY:original.y,spriteSize:original.w,spriteHeight:original.h}
      : {mapX:p.x*mapRatio,mapY:p.y*mapRatio,spriteSize:p.w*mapRatio,spriteHeight:p.h*mapRatio};
    return <MapNameplate key={key} building={box} mapScale={scale} name={name} level={level<0?"ruined":"level_"+Math.max(1,level)} working={working}/>;
  });
}
