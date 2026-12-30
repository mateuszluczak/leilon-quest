// North edge of the walkable deck, including the caps of the mooring posts.
// Clip the sprites, never the moving people. Coordinates are in the same world
// as the terrain so a change of zoom cannot displace the cut.
const west = [[0,155],[76,155],[76,172],[131,207],[131,204],[141,201],[141,213],[190,243],[207,235],[207,223],[217,223],[217,229],[266,201],[266,192],[277,191],[277,200],[360,153]];
const quay = [
  [0,154],[74,169],[81,171],[130,201],[130,197],[141,197],[141,207],[188,238],
  [189,234],[199,234],[199,242],[208,248],[216,246],[221,253],
  [305,310],[306,299],[316,299],[316,317],[367,352],[377,355],
  [418,383],[419,382],[423,382],[432,382],[435,392],[477,422],[479,419],
  [488,420],[490,430],[531,462],[534,458],[542,458],[545,467],[590,500],
  [590,497],[601,498],[601,507],[642,548],[644,542],[654,542],[654,554],
  [698,591],[700,585],[710,585],[710,597],[753,629],[768,629],[840,690]
];

export function quayMask(id:string,left:number,top:number){
  if(!["12","13","14","29","fishery"].includes(id))return;
  const [x,y,edge]=id==="12"?[1090,1070,west] as const:[1400,1300,quay] as const;
  if(left>x+edge.at(-1)![0] || left<x-300 || top<y-300 || top>y+edge.at(-1)![1]+100)return;
  const points=edge.map(([a,b])=>(x+a-left)+"px "+(y+b-top)+"px").join(",");
  return "polygon(-500px -500px,"+points+",1000px 900px,1000px -500px)";
}
