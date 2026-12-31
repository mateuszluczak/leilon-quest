import type { Building } from "@/lib/schema";

// The shrouds lie on the ground west of the chapel. Each row follows the
// isometric ground plane. The cemetery panel still shows the exact total.
export function Unburied({site,count,night}:{site:Building;count:number;night:boolean}){
  const x=site.mapX+site.spriteSize*.12;
  const y=site.mapY+(site.spriteHeight||site.spriteSize)*.81;
  return <div aria-hidden className="absolute inset-0 pointer-events-none">
    {Array.from({length:Math.min(count,12)},(_,index)=>{
      const row=Math.floor(index/4),col=index%4;
      const top=y-8*col+17*row;
      return <img key={index} alt="" draggable={false} src={"/sprites/bodies-"+index%4+".webp"}
        className="absolute" style={{
          left:x-15*col-33*row-6,top:top-19,height:38,width:12,zIndex:Math.round(top),
          transform:"scaleY(.63) rotate("+[52,47,51,55][index%4]+"deg)",
          filter:(night?"brightness(.31) ":"")+"drop-shadow(2px 3px 1px #20140698)",
        }}/>;
    })}
  </div>;
}
