import type { Weather } from "./weather";
import type { BuildingWithNpcs } from "./types";
import { isBuildingClosed } from "./game-data";

export const AUTOMATIC = "automatic";
export function musicUrl(track:string) {
  return track === AUTOMATIC ? "/audio/theme.mp3" : "/api/music/" + encodeURIComponent(track);
}

type Position = {x:number; y:number};
type Camera = Position & {width:number; height:number; scale:number; fit:number};
type Sound = "wind"|"crickets"|"rain"|"storm"|"day"|"night"|"bay"|"builders"|"temple"|"tavern"|"revelry"|"boats"|"homes"|"camp"|"goats"|"cart"|"fountain";
export type Source = Position & {sound:Sound; volume:number; rate?:number};
// Shared between the map animation and the audio clock without React renders.
export class AudioScene {
  camera?: Camera;
  weather: Weather = "clear";
  speak?: (key: string, lines: string[]) => void;
  openBuilding?: (id: string) => void;
  thunder?: (x: number) => void;
  setWeather(weather: Weather) { this.weather = weather; }
  sources: Source[]=[];
  cart?: Source;
  child?: Position;
  setChild(point?: Position) { this.child = point; }
  boats = new Map<number, Source>();
  water:Position[]=[];
  strike?: (kind:"wood"|"smith"|"feet"|"armor",point:Position)=>void;
  setWater(points:Position[]) { this.water=points; }
  setBoat(id:number,x:number,y:number,rowing:boolean) {
    this.boats.set(id,{x,y,sound:"boats",volume:rowing ? .47 : .09,rate:.97+(id%4)*.025});
  }
  setCamera(camera?:Camera) { this.camera=camera; }
  setSources(sources:Source[]) { this.sources=sources; }
  setCart(cart?:Source) { this.cart=cart; }
}

export function citySources(buildings:BuildingWithNpcs[], hidden:string[], night:boolean, wall?:Position) {
  const sources:Source[]=[];
  const visible=buildings.filter(b=>!hidden.includes(b.id));
  const guild=visible.find(b=>b.id==="builders_guild");
  const building=!night && guild && guild.workers>0 && guild.level!=="ruined";
  if(building && wall) sources.push({...wall,sound:"builders",volume:.46});
  for(const b of visible) {
    const add=(sound:Sound, volume:number, x=.5,y=.55)=>{
      sources.push({sound,volume,x:b.mapX+b.spriteSize*x,y:b.mapY+(b.spriteHeight||b.spriteSize)*y});
    };
    if(b.upgradeEndDate) {
      if(building) add("builders",.46);
      continue;
    }
    if(b.level==="ruined" || isBuildingClosed(b)) continue;
    switch(b.id){
      case "temple": add("temple",night ? .23 : .39); break;
      case "tavern": add(night?"revelry":"tavern",night ? .56 : .44); break;
      case "residential": if(!night) add("homes",.42); break;
      case "settlers_camp": add("camp",night ? .47 : .36); break;
      case "pinchwit_farm": if(!night) add("goats",.39); break;
      case "market": add("fountain",night ? .28 : .4,220/553,259/397); break;
    }
  }
  return sources;
}

export function audioZoom({scale,fit}:Camera) {
  return Math.sqrt(Math.min(1,Math.max(0,Math.log(scale/fit)/Math.log(Math.max(1.01,4/fit)))));
}

export function spatialMix(camera:Camera, source:Position & {volume:number}, reach=1) {
  const {width,height,x,y,scale}=camera;
  const dx=(source.x*scale+x)/width-.5;
  const dy=(source.y*scale+y)/height-.5;
  // Full travel from the fitted city to the maximum 4x map scale.
  const zoom=audioZoom(camera);
  const radius=(.28+.54*zoom)*reach;
  const t=Math.max(0,1-Math.hypot(dx,dy)/radius);
  const screen=Math.max(0, Math.min(1,(.58+.18*(reach-1)-Math.max(Math.abs(dx),Math.abs(dy)))/.14));
  const gain=source.volume*(.25+.75*zoom)*t*t*(3-2*t)*screen;
  return {gain,pan:Math.max(-.8,Math.min(.8,dx*1.65))};
}

// Use the closest visible water rather than stacking many wave loops.
export function bayMix(camera:Camera,points:Position[]) {
  let gain=0, weight=0, balance=0;
  for(const point of points){
    const sample=spatialMix(camera,{...point,volume:.58},1.42);
    gain=Math.max(gain,sample.gain);
    weight+=sample.gain;
    balance+=sample.pan*sample.gain;
  }
  return {gain,pan:weight ? balance/weight : 0};
}

// Keep the last recording out of the first draw of the next cycle, too.
export function drawLine(lines: string[], history: string[]) {
  const heard = history.filter(path => lines.includes(path));
  let available = lines.filter(path => !heard.includes(path));
  if (!available.length) {
    available = lines.filter(path => lines.length === 1 || path !== heard.at(-1));
    heard.length = 0;
  }
  const line = available[Math.floor(Math.random() * available.length)];
  return { line, history: [...heard, line] };
}
