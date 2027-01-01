import { halfHeight, halfWidth } from "@/lib/city-grid";
import { homes } from "@/lib/game-data";
import type { Design } from "@/lib/plots";
import sizes from "./town-sizes.json";

// Ground level is independent of sprite height, shadows and scaffolding.
export const constructionSprite="/sprites/plot-construction.webp";
// Match the warehouse and wharf timber while retaining the inked edges.
export const constructionTone="contrast(.85) brightness(.79) saturate(.92) hue-rotate(-5deg) drop-shadow(5px 10px 1px rgba(32,19,10,.32))";
export const plotDepth = 32;
export const yardDepth = (height:number) => height * .67 + plotDepth;
type Piece = {sprite:string; left:number; top:number; width:number; height:number; depth:number};
type Placement = [id:keyof typeof sizes,x:number,y:number,scale?:number];
// Coordinates locate the ground contact, excluding the long painted shadows.
const farms:Record<string,Placement[][]>={
  farm:[
    [["87",-63,32,.83],["91",40,-5,.68]],
    [["84",-4,17,.66]],
    [["83",0,17,.62]],
  ],
  farmM:[
    [["71",-79,31,.77],["92",49,-19,.71]],
    [["86",67,-26,.8],["91",-62,32,.74]],
    [["88",-74,26,.76],["92",49,-19,.71]],
  ],
  farmL:[
    [["76",88,-28,.89],["91",-81,47,.87]],
    [["71",-101,46,.92],["83",46,-15,.74]],
    [["84",68,-19,.78],["92",-90,44,.81]],
  ],
};
const houses:Record<string,Placement[][]>={
  house:[[["11",0,0]],[["18",0,0]],[["25",0,0]],[["35",0,0]],[["36",0,0]],[["13",0,0]]],
  houseM:[[["21",0,0]],[["22",0,0]],[["37",0,0]],[["42",0,0]],[["43",0,0]],[["90",0,0]],[["34",0,0]],[["38",0,0]],[["82",0,0]]],
  houseL:[[["23",0,0]],[["24",0,0]],[["32",-55,-21],["87",83,22]],[["33",0,0]],[["31",0,0]]],
};
const layouts={...houses,...farms};
export const lotAssets=new Set(Object.values(layouts).flat()
  .flatMap(layout=>layout.map(([asset])=>asset+".webp")));

// Use the primary atlas ID as a stable key even when catalogue entries are reordered.
export function variantsFor(design:Design):string[]{
  return layouts[design]?.map(layout=>layout[0][0])??[];
}

// Front edge of the masonry in each house sprite, measured without its shadow.
const front: Record<string,number> = {
  "11":.81,"18":.78,"25":.93,"35":.86,"36":.83,"13":.81,
  "21":.85,"22":.88,"37":.88,"42":.81,"43":.81,"90":.79,
  "34":.83,"38":.83,"82":.86,"23":.78,"24":.91,"32":.82,"33":.89,"31":.86,
};

export function lotArt(id:string,design:Design,level=1,working=false,variant?:string):Piece[]{
  // lotCells rounds its anchor down on even axes. Centre the art on the actual lot.
  const home=homes[design as keyof typeof homes];
  const [w,h]=home?.size??[1,1];
  const di=w%2 ? 0 : .5, dj=h%2 ? 0 : .5;
  const cx=(di-dj)*halfWidth, cy=(di+dj)*halfHeight;
  const edge=cy+(w+h)*halfHeight/2-9;
  if(working){
    const width=home?Math.min(220,22*(w+h)):196,height=width*295/384;
    return [{sprite:constructionSprite,
      width,height,left:cx-width/2,top:(home?edge:32)-height,depth:plotDepth}];
  }
  const pool=layouts[design];
  const seed=Array.from(id).reduce((sum,c)=>sum*31+c.charCodeAt(0),0)>>>0;
  // Older saves have no explicit selection. Preserve their existing appearance.
  const placements=pool.find(layout=>layout[0][0]===variant)??(farms[design]?pool[0]:pool[(seed+(level-1)*2)%pool.length]);
  return placements.map(([asset,x,y,scale=1])=>{
    const [width,height]=sizes[asset].map(n=>n*scale);
    if(home){
      const base = edge + y - (placements.length>1 ? 24 : 0);
      return {sprite:"/sprites/town/"+asset+".webp",width,height,left:cx+x-width/2,
        top:base-height*(front[asset]??.84),depth:y+plotDepth};
    }
    const mill=asset==="71"||asset==="76";
    const depth=y+(mill?24:Math.min(44,height*.22));
    return {sprite:"/sprites/town/"+asset+".webp",width,height,left:x-width/2,top:depth-height*(mill?.67:.88),depth:y+plotDepth};
  });
}
