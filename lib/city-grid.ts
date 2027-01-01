import { campPieces, patches } from "./camp-layout";
import type {Building} from "./schema";

// Map survey at 1800px, independent of screen zoom. Only include continuous
// land. Gaps between polygons reserve the roads, gate approaches and ramparts.
export const mapRatio=4096/1800;
export const halfWidth=26, halfHeight=14;
type Point=[number,number];
export type Cell={i:number;j:number;x:number;y:number};
type Site=Partial<Pick<Building,"level"|"upgradeEndDate"|"upgradePrevLevel">> & Pick<Building,"id"|"mapX"|"mapY"|"spriteSize"|"spriteHeight">;
function polygon(s:string):Point[]{
  return s.split(" ").map(p=>p.split(",").map(Number) as Point);
}
export const districts={
  "Town Centre":"Centrum",
  "Waterfront":"Nabrzeże",
  "North Gate":"Brama Północna",
  "South Gate":"Brama Południowa",
  "Beyond the Gate of Souls":"Za Bramą Dusz",
};
export type District=keyof typeof districts;
// Survey sectors retain the physical breaks in buildable land even when
// adjacent sectors share a district name.
const sectors:Record<string,District>={
  quay:"Waterfront", harbour:"Waterfront", west:"Town Centre", high:"Town Centre", east:"Town Centre",
  south:"South Gate", north:"North Gate", cemetery:"Beyond the Gate of Souls",
};
const survey=[
 ["quay","133,445 257,445 435,350 473,365 485,403 540,440 595,473 604,541 509,526 450,534 346,486 251,485 142,465"],
 ["west","552,321 643,269 764,219 830,232 840,260 763,296 758,316 779,332 853,341 886,384 760,444 701,420 640,390"],
 ["high","779,332 940,276 993,288 1034,338 909,375 822,406"],
 ["high","1001,274 1155,277 1305,317 1259,369 1126,321 1072,330"],
 ["east","1284,368 1357,308 1455,343 1528,391 1574,481 1587,583 1544,514 1402,456"],
 ["east","1402,538 1430,510 1515,550 1527,644 1465,576"],
 ["east","1173,396 1321,458 1391,492 1372,509 1288,530 1238,568 1106,644 1034,629 1097,505"],
 ["east","1147,670 1323,550 1385,551 1500,653 1469,747 1295,718"],
 ["west","783,471 957,392 1023,425 1099,499 1033,624 935,589 846,524"],
 // Continuous meadow between the tower and temple, joining east and west.
 ["east","1065,435 1200,420 1150,531 1078,566 1015,520 1040,480"],
 ["harbour","967,779 1094,802 1227,821 1394,836 1251,925 1167,975 1068,1011 977,975 989,922 964,888"],
 ["south","137,326 219,239 274,226 344,271 401,308 244,421 151,422"],
 ["south","412,207 493,136 608,109 683,161 618,217 535,218 466,249"],
 ["south","599,71 765,47 834,134 745,171 689,171 630,153"],
 ["south","806,159 886,123 1027,124 1093,152 978,159"],
 ["cemetery","1309,152 1482,184 1538,173 1627,149 1683,215 1644,294 1570,285 1484,248 1384,199"],
 ["cemetery","1695,377 1780,398 1764,557 1701,625"],
 ["north","1678,641 1756,619 1768,799 1793,900 1718,907 1613,818 1637,758"],
 ["north","1083,1058 1180,993 1258,981 1361,945 1481,889 1540,877 1626,955 1720,1051 1644,1126 1557,1076 1502,1077 1446,1100 1351,1134 1133,1145 1066,1111"],
].map(([zone,s])=>({zone,poly:polygon(s)}));

// Rectangular lots in the two axes of the isometric grid, in parcel order.
// The fourth coordinate is the depth in cells. No roof or shadow pixels.
type Rect=[number,number,number,number];
const foundations:Rect[]=[
 [54,-1,5,4],[64,-11,4,7],[74,-5,4,4],[74,-30,5,4],[80,-32,4,4],
 [88,-34,4,3],[96,-34,6,4],[104,-29,5,4],[96,-7,4,6],[95,-11,5,4],
 [105,2,3,3],[68,19,3,3],[88,20,5,4],[106,24,4,3],[107,18,5,5],
 [124,11,6,6],[59,1,5,4],[64,-15,2,3],[66,-17,4,4],[74,1,5,5],
 [79,1,3,5],[82,2,6,5],[67,-24,5,4],[79,-28,4,5],[83,-2,3,3],
 [82,-9,5,5],[96,-16,4,5],[88,-30,4,5],[81,20,4,5],[119,25,7,7],
];
// Centre of the foundation relative to the sprite, width and depth in cells.
const anchors:Record<string,Rect>={
 market:[.5,.59,13,13],
 pinchwit_farm:[.5,.54,6,8], lumberyard:[.5,.61,7,6],
 barracks:[.5,.62,6,5], builders_guild:[.5,.65,6,6],
 warehouse:[.5,.63,3,7], fishery:[.5,.5,6,5], barge_yard:[.5,.67,6,6],
 temple:[.5,.71,6,5], tavern:[.5,.65,6,6],
 residential:[.5,.67,7,4],
 // Talivar's masonry is centred around y=400 in the 657px sprite. The tail is shadow.
 tower_of_talivar:[.5,.61,6,6],
 smithy:[.5,.68,4,4], graveyard:[.5,.7,4,4],
};
function rectangle([i,j,w,h]:Rect){
  return Array.from({length:w*h},(_,k)=>cell(i+k%w,j+Math.floor(k/w)));
}
// Enclose the maximum camp in one isometric rectangle. The SVG uses
// xMidYMid meet, so apply its uniform scale before projecting to grid cells.
const campPoints=campPieces.flatMap(([kind,dx,dy])=>
  polygon(patches[kind]).map(([x,y])=>[x+dx-220,y+dy-196] as Point));
function campFoundation(b:Site){
  const height=b.spriteHeight||b.spriteSize;
  const scale=Math.min(b.spriteSize/440,height/392);
  const corners=campPoints.map(([dx,dy])=>{
    const x=(b.mapX+b.spriteSize/2+dx*scale)/halfWidth;
    const y=(b.mapY+height/2+dy*scale)/halfHeight;
    return [Math.round((y+x)/2),Math.round((y-x)/2)];
  });
  const cols=corners.map(([i])=>i),rows=corners.map(([,j])=>j);
  const i=Math.min(...cols),j=Math.min(...rows);
  return rectangle([i,j,Math.max(...cols)-i+1,Math.max(...rows)-j+1]);
}
function foundation(b:Site){
  if(b.id==="settlers_camp")return campFoundation(b);
  const [u,v,w,h]=anchors[b.id]??[.5,.7,4,4];
  const x=(b.mapX+u*b.spriteSize)/halfWidth;
  const y=(b.mapY+v*(b.spriteHeight||b.spriteSize))/halfHeight;
  return rectangle([Math.round((y+x-w+1)/2),Math.round((y-x-h+1)/2),w,h]);
}
function inside(x:number,y:number,poly:Point[]){
  let hit=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [a,b]=poly[i],[c,d]=poly[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;
  }
  return hit;
}
function cell(i:number,j:number):Cell {
  return {i,j,x:(i-j)*halfWidth,y:(i+j)*halfHeight};
}
function scan(poly:Point[],strict=false){
  const cells:Cell[]=[];
  const xx=poly.map(p=>p[0]*mapRatio/halfWidth), yy=poly.map(p=>p[1]*mapRatio/halfHeight);
  for(let a=Math.floor(Math.min(...xx));a<=Math.max(...xx);a++){
    for(let b=Math.floor(Math.min(...yy));b<=Math.max(...yy);b++){
      if((a+b)%2)continue;
      const c=cell((b+a)/2,(b-a)/2);
      const offsets=strict?[[0,0],[1,0],[0,1],[-1,0],[0,-1]]:[[0,0]];
      if(offsets.every(([dx,dy])=>inside((c.x+dx*halfWidth)/mapRatio,(c.y+dy*halfHeight)/mapRatio,poly)))cells.push(c);
    }
  }
  return cells;
}
export const cellKey=(c:Cell)=>c.i+","+c.j;
const zones=new Map<string,string>();
const surveyed=survey.flatMap(({zone,poly})=>scan(poly,true).map(c=>{zones.set(cellKey(c),zone);return c}));
const originals=foundations.map(rectangle);
// Keep atlas numbering stable. Previously upgraded homes retain their foundations.
export const vacantHomes = new Set(["02","03","05","07","08","10","16"]);
const atlasId=(i:number)=>String(i+1).padStart(2,"0");
export function originalHouseArea(id:string){
  return originals[Number(id)-1]?.length;
}
// Include rubble in the survey, but keep its cells reserved until demolition
// finishes. A cleared foundation can bridge two neighbouring survey sectors.
// Foundations omitted from the original terrain survey are usable after demolition.
const originalSites:Record<string,Rect>={
  fishery:[95,21,6,5],market:[107,-14,13,13],tavern:[97,-22,6,6],temple:[94,2,6,5],
  tower_of_talivar:[78,-19,6,6],smithy:[75,-9,4,4],barracks:[64,-1,6,5],
  graveyard:[89,-50,4,4],lumberyard:[39,-23,7,6],pinchwit_farm:[38,11,6,8],
  builders_guild:[97,-29,6,6],residential:[55,-8,7,4],aubreys_shoppe:[109,2,4,4],warehouse:[91,2,3,7],
};
const originalLots=Object.entries(originalSites).map(([id,rect])=>({id,cells:rectangle(rect)}));
for(const {id,cells} of originalLots)for(const c of cells){
  const key=cellKey(c);
  if(!zones.has(key))zones.set(key,id==="fishery"?"quay":id==="graveyard"?"cemetery":
    ["lumberyard","pinchwit_farm"].includes(id)?"south":"high");
}
const rubble=[...originals.flat(),...originalLots.flatMap(l=>l.cells)];
const rubbleKeys=new Set(rubble.map(cellKey));
const terrain=[...new Map([...surveyed,...rubble].map(c=>[cellKey(c),c])).values()];
for(const c of rubble)if(!zones.has(cellKey(c)))zones.set(cellKey(c),c.j>=20?"harbour":"high");
function contiguous(c:Cell,other:Cell){
  const k=cellKey(c),o=cellKey(other);
  return zones.has(o)&&(zones.get(o)===zones.get(k)||rubbleKeys.has(o)||rubbleKeys.has(k));
}
export const houseCells=(c:Cell)=>Array.from({length:9},(_,k)=>cell(c.i+k%3-1,c.j+Math.floor(k/3)-1));
export const plotsOnLand=terrain.filter(c=>houseCells(c).every(d=>contiguous(c,d)))
 .map(c=>({id:"P"+c.i+"-"+c.j,zone:sectors[zones.get(cellKey(c))!],cell:c}));

const fixedDistricts:Record<string,District>={
  fishery:"Waterfront", pinchwit_farm:"South Gate", lumberyard:"South Gate",
  settlers_camp:"North Gate", graveyard:"Beyond the Gate of Souls",
};
export function siteDistrict(site:Site):District {
  const cells=foundation(site);
  const district=cells.map(c=>sectors[zones.get(cellKey(c))??""]).find(Boolean);
  return district??fixedDistricts[site.id]??"Town Centre";
}
export function buildingDistrict(id:string,cells:Cell[]):District{
  const sector=zones.get(cellKey(cells[0]));
  return fixedDistricts[id]??(sector?sectors[sector]:"Town Centre");
}

export function awaitsPlacement(b:Site){
  return (b.id==="barge_yard" || b.upgradePrevLevel==="removed") && b.level==="ruined" && !b.upgradeEndDate;
}
export function sitePosition(b:Site,c:Cell){
  const [u,v,w,h]=anchors[b.id]??[.5,.7,4,4];
  const di=w%2?0:.5,dj=h%2?0:.5;
  return {mapX:Math.round(c.x+(di-dj)*halfWidth-b.spriteSize*u),
    mapY:Math.round(c.y+(di+dj)*halfHeight-(b.spriteHeight||b.spriteSize)*v)};
}
export function siteSize(id:string):readonly [number,number]{
  const [, ,w,h]=anchors[id]??[.5,.7,4,4];
  return [w,h];
}
type Dimensions=readonly [number,number];
export const lotCells=(c:Cell,[w,h]:Dimensions)=>{
  return rectangle([c.i-Math.floor((w-1)/2),c.j-Math.floor((h-1)/2),w,h]);
};

const outerSectors=new Set(["north","south","cemetery"]);
function beyondWalls(c:Cell){
  return outerSectors.has(zones.get(cellKey(c))??"");
}

// Permanent exclusions apply to every occupied cell, including the outskirts
// of larger lots. Keep the plot IDs available for previously placed buildings.
const reservedTerrain = [
  // Gate of Souls footpath between the wall and the cemetery.
  "1510,257 1540,249 1578,256 1593,247 1605,262 1584,280 1510,276",
  "932,582 1018,540 1045,574 966,620",
  // Talivar Hill, including a strip of grass below the slope.
  "959,390 1018,357 1100,357 1196,419 1145,467 1064,495 997,459",
  // Market stalls, carts and paving beyond the selectable foundation.
  "1180,651 1340,538 1400,551 1500,648 1458,745 1295,718",
  // Lone tree outside the north gate.
  "1689,740 1739,740 1739,807 1689,807",
].flatMap(points => scan(polygon(points)).map(cellKey));

export function cityGrid(buildings:Site[],placed:string[]=[],size:Dimensions=[3,3],sizes:Record<string,Dimensions>={},cleared:string[]=[],restriction:"outside"|"waterfront"|false=false){
  const allowed=(c:Cell)=>restriction==="waterfront"
    ? sectors[zones.get(cellKey(c))??""]==="Waterfront"
    : !restriction || beyondWalls(c);
  const sites=new Map<string,Cell[]>();
  const used=new Set(reservedTerrain);
  function reserve(id:string,cells:Cell[]){
    sites.set(id,cells);
    cells.forEach(c=>used.add(cellKey(c)));
  }
  const reclaimed:Cell[]=[];
  for(const {id,cells} of originalLots){
    const site=buildings.find(b=>b.id===id);
    if(!site)continue;
    if(awaitsPlacement(site)||site.mapX || site.mapY){
      for(const c of cells)used.delete(cellKey(c));
      reclaimed.push(...cells);
    }
  }
  originals.forEach((cells,i)=>{
    const id=atlasId(i);
    if((vacantHomes.has(id) && !placed.includes(id)) || (cleared.includes(id)))reclaimed.push(...cells);
    else reserve(id,cells);
  });
  for(const s of plotsOnLand)if(placed.includes(s.id)&&!cleared.includes(s.id))reserve(s.id,lotCells(s.cell,sizes[s.id]??[3,3]));
  for(const b of buildings)if(b.spriteSize>0 && (b.mapX || b.mapY) && !awaitsPlacement(b))reserve(b.id,foundation(b));
  // Keep the new house off the existing masonry. Tall silhouettes also
  // block placement behind them where a player could not see the new home.
  const tall=buildings.filter(b=>!awaitsPlacement(b)&&["tower_of_talivar","graveyard","temple"].includes(b.id));
  const footprint=(c:Cell)=>lotCells(c,size);
  const free=plotsOnLand.filter(p=>{
    if(!allowed(p.cell))return false;
    if(!rubbleKeys.has(cellKey(p.cell))&&tall.some(b=>Math.abs(p.cell.x-b.mapX-b.spriteSize/2)<b.spriteSize*.45+halfWidth &&
      p.cell.y>b.mapY && p.cell.y<b.mapY+(b.spriteHeight||b.spriteSize) * (b.id==="tower_of_talivar" ? anchors.tower_of_talivar[1] : 1)))return false;
    return footprint(p.cell).every(c=>!used.has(cellKey(c)) && contiguous(p.cell,c) && allowed(c));
  });
  // The perimeter of the last legal foundation is usable too. Clicking its
  // outer cells snaps inward to that placement instead of adding a second gap.
  const targets=new Map(free.map(s=>[cellKey(s.cell),{id:s.id,cell:s.cell}]));
  for(const s of free)for(const c of footprint(s.cell)){
    if(!targets.has(cellKey(c))) targets.set(cellKey(c),{id:s.id,cell:c});
  }
  const fragments=reclaimed.filter(c=>allowed(c)&&!used.has(cellKey(c))&&!targets.has(cellKey(c)));
  return {sites,free,targets:[...targets.values()],fragments};
}
