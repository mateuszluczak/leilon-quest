import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
const dir="public/sprites/town";
mkdirSync(dir,{recursive:true});
const rows=[
 [3,101,[250,333,445,536,620,730,834,940,1007,1094]],
 [101,182,[250,351,439,559,675,741,825]],
 [185,296,[245,348,442,552,645,724,791,881,984,1065]],
 [297,391,[255,348,445,549,660]],
 [393,489,[265,344,465,557,650,732,822]],
 [490,579,[255,362,446,560,722]],
 [579,701,[268,355,438,571,676,799,917]],
 [702,787,[270,352,426,541,632,702,781,836,915,995,1081]],
 [792,865,[275,362,450]],
];
const src=await sharp("raw/buildings.png").raw().toBuffer();
const sizes={};
for(const [i,[y,b,xs]] of rows.entries())for(let j=1;j<xs.length;j++){
 const id=(i+1)*10+j;
 const scale=8192/1350;
 const [left,top,right,bottom]=[xs[j-1],y,xs[j],b].map(n=>Math.round(n*scale));
 const raw={width:right-left,height:bottom-top,channels:4};
 const crop=Buffer.alloc(raw.width*raw.height*4);
 for(let y=top;y<bottom;y++)src.copy(crop,(y-top)*raw.width*4,(8192*y+left)*4,(8192*y+right)*4);
 const {data,info}=await sharp(crop,{raw}).trim({threshold:1}).png().toBuffer({resolveWithObject:true});
 const w=Math.round(info.width/2);
 const image=await sharp(data).resize(w).webp({lossless:true}).toFile(dir+"/"+id+".webp");
 sizes[id]=[image.width,image.height];
}
writeFileSync("components/map/town-sizes.json",JSON.stringify(sizes)+"\n");
