import { readdirSync } from "node:fs";
import { join } from "node:path";

// Enumerate only bundled game assets, never uploads or unrelated public files.
function files(dir:string):string[] {
  return readdirSync(join(process.cwd(),"public",dir),{withFileTypes:true}).flatMap(entry=>{
    const path=dir+"/"+entry.name;
    if(entry.isDirectory()) return files(path);
    return entry.isFile() && /\.(webp|png|mp3|wav)$/i.test(path) ? ["/"+path] : [];
  });
}
export const mapAssets = [...files("sprites"), ...files("audio")];
