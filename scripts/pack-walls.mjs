import sharp from "sharp";
import {writeFileSync} from "node:fs";
// Ship the common terrain once. Higher levels are sparse transparent changes.
const width=4096,height=2806,raw={width,height,channels:3};
const read=name=>sharp("raw/palisade-"+name+".png").removeAlpha().resize(width,height).raw().toBuffer();
const base=await read('ruined');
await sharp(base,{raw}).webp({quality:94}).toFile("public/sprites/map-background.webp");
const bounds={};
for(const level of [1,2,3]){
 const next=await read("level"+level);
 const delta=Buffer.alloc(width*height*4);
 let left=width,top=height,right=0,bottom=0;
 for(let i=0;i<width*height;i++){
  const j=i*3;
  if(Math.max(...[0,1,2].map(c=>Math.abs(base[j+c]-next[j+c])))<2)continue;
  const x=i%width,y=Math.floor(i/width);
  left=Math.min(x,left);right=Math.max(x,right);top=Math.min(top,y);bottom=Math.max(bottom,y);
  delta.set(next.subarray(j,j+3),4*i);delta[4*i+3]=255;
 }
 const rect={left,top,width:right-left+1,height:bottom-top+1};
 bounds[level]=rect;
 console.log(level,rect);
 await sharp(delta,{raw:{width,height,channels:4}}).extract(rect).webp({quality:94}).toFile("public/sprites/palisade-"+level+".webp");
}
writeFileSync("components/map/walls.json",JSON.stringify(bounds,null,2)+"\n");
