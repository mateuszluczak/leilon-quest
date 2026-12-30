import { lotAssets } from "@/components/map/lot-art";
import layout from "@/components/map/town-layout.json";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const used = new Set(Object.values(layout).map(site=>site.id+".webp"));

// Enumerate only bundled game assets, never uploads or unrelated public files.
function files(dir:string):string[] {
  return readdirSync(join(process.cwd(),"public",dir),{withFileTypes:true}).flatMap(entry=>{
    if(dir==="sprites/town" && !entry.name.startsWith("snow-") && !used.has(entry.name) && !lotAssets.has(entry.name))return [];
    const path=dir+"/"+entry.name;
    if(entry.isDirectory()) return files(path);
    return entry.isFile() && /\.(webp|png|mp3|wav)$/i.test(path) ? ["/"+path] : [];
  });
}
export const mapAssets = [...files("sprites"), ...files("audio")];
