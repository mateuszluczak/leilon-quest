import type { Building } from "@/lib/schema";

// Without a chapel, use the grass outside the Gate of Souls, off the building grid.
export function Unburied({site,count,night}:{site?:Building;count:number;night:boolean}){
  const x=site ? site.mapX+site.spriteSize*.12 : 3490;
  const y=site ? site.mapY+(site.spriteHeight||site.spriteSize)*.81 : 590;
  return <div aria-hidden className="absolute inset-0 pointer-events-none">
    {Array.from({length:Math.min(count,12)},(_,index)=>{
      const row=Math.floor(index/4),col=index%4;
      const top=y+8*col-17*row;
      // The sprite already contains the angle and ground shadow.
      return <img key={index} alt="" draggable={false} src={"/sprites/bodies-"+(col+row)%4+".webp"}
        className="absolute" style={{
          left:x-15*col-33*row-15,top:top-10,width:30,height:20,zIndex:Math.round(top),
          filter:night?"brightness(.31)":undefined,
        }}/>;
    })}
  </div>;
}
