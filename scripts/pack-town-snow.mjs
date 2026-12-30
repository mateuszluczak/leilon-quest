import sharp from "sharp";
import {readFileSync} from "node:fs";
// Extract only the existing hand-painted snow that belongs to a given roof.
const atlas=JSON.parse(readFileSync("components/map/town-layout.json"));
for(const [key,{x,y,w,h,id}] of Object.entries(atlas)){
 const mask=await sharp("public/sprites/town/"+id+".webp").resize(w,h,{fit:"fill"}).png().toBuffer();
 await sharp(process.argv[2]).extract({left:x,top:y,width:w,height:h})
   .composite([{input:mask,blend:"dest-in"}]).webp({quality:65}).toFile("public/sprites/town/snow-"+key+".webp");
}
