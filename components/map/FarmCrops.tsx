import { mapFrame, cancelMapFrame } from "./mapFrames";
import { useEffect, useRef } from "react";

// Furrows in the 333 × 196 farm sprite, back to front, inside the fence.
const rows = [
  [156,63,260,26], [164,72,285,29], [173,81,296,38],
  [182,90,308,46], [193,98,318,55], [224,99,320,66],
  [268,95,320,77], [303,94,320,88],
];

export type CropStage="seedlings"|"grain"|"stubble";
type Field={width:number;height:number;rows:number[][]};
// Positions in each original sprite, excluding the hay, sheds and fence rails.
const fields:Record<string,Field>={
  pinchwit:{width:333,height:196,rows},
  "83":{width:307,height:165,rows:[
    [21,118,69,92],[26,130,79,103],[42,140,95,111],[72,141,196,65],
    [98,141,209,73],[125,140,231,77],[163,134,245,87],[204,124,251,98],
  ]},
  "84":{width:235,height:225,rows:[
    [51,89,101,85],[24,107,105,101],[25,121,107,115],[29,134,111,128],
    [32,148,114,142],[36,161,116,155],
  ]},
  "91":{width:189,height:140,rows:[
    [82,25,156,78],[57,22,146,91],[45,29,133,103],[33,39,120,112],
    [22,49,107,119],[14,60,90,120],[12,76,68,119],[14,91,47,114],
  ]},
  "92":{width:211,height:121,rows:[
    [51,51,150,17],[24,71,160,25],[27,82,170,34],[37,93,182,42],
    [53,99,191,53],[88,99,193,65],[132,94,194,76],[168,94,195,87],
  ]},
};
function drawField(ctx:CanvasRenderingContext2D, field:Field, stage:CropStage, phase:number) {
  const ripe=stage==="grain", autumn=stage==="stubble";
  let seed=139;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  ctx.setTransform(2,0,0,2,field===fields.pinchwit?-300:0,field===fields.pinchwit?-12:0);
  ctx.lineCap="round";
  for(const [x0,y0,x1,y1] of field.rows) {
    for(let x=x0;x<x1;x+=ripe ? 1.1+rand() : autumn ? 3+rand()*2 : 6+rand()*2) {
      const y=y0+(y1-y0)*(x-x0)/(x1-x0)+rand()*2-1;
      const h=ripe ? 10+rand()*5 : autumn ? 4+rand()*3 : 3+rand()*2;
      ctx.fillStyle="#25170988";
      ctx.beginPath();
      ctx.ellipse(x+1,y+1,ripe?3:2,1,-.28,0,Math.PI*2);
      ctx.fill();
      const bend=ripe ? 1.65*Math.sin(phase-x*.044-y*.035)+.48*Math.sin(2*phase-x*.08) : 0;
      for(const side of [-1,1,0]) {
        const tip=x+side*(1.3+rand()*1.7)+bend*(side ? .58 : 1);
        const top=y-h*(side ? .52+rand()*.32 : 1);
        ctx.beginPath();
        ctx.moveTo(x,y);
        ctx.quadraticCurveTo(x,top+1,tip,top);
        ctx.lineWidth=1.9;
        ctx.strokeStyle=ripe||autumn?"#5c3619":"#233015";
        ctx.stroke();
        ctx.lineWidth=1;
        ctx.strokeStyle=ripe ? (side?"#aa772f":"#d6a64d") : autumn ? (side?"#956337":"#cc9f60") : (side?"#759336":"#acbd56");
        ctx.stroke();
        if(ripe) {
          ctx.beginPath();
          ctx.ellipse(tip,top,1.1,2.7,side*.4+bend*.09,0,Math.PI*2);
          ctx.fillStyle=rand()<.5?"#c38c37":"#e0b158";
          ctx.fill();
          ctx.lineWidth=.48;
          ctx.strokeStyle="#73431f";
          ctx.stroke();
          ctx.fillStyle="#e7c476";
          ctx.fillRect(tip-.6,top-1.6,.7,1.5);
        }
      }
    }
  }
}

// One shared wind cycle per field shape, independent of the number of farms.
const cycles=new Map<Field,HTMLCanvasElement[]>();
export default function FarmCrops({animated,stage,night,storm,asset="pinchwit"}:{animated:boolean;stage:CropStage;night:boolean;storm:boolean;asset?:string}) {
  const field=fields[asset];
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current;
    const ctx=canvas?.getContext("2d");
    if(!canvas || !ctx || !field)return;
    const original=field===fields.pinchwit;
    const x=original?300:0,y=original?12:0;
    const width=original?350:canvas.width,height=original?196:canvas.height;
    const ripe=stage==="grain";
    const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
    // Cache only the field, so each wind frame costs a single small blit.
    const frames:HTMLCanvasElement[]=ripe && animated ? cycles.get(field)??[] : [];
    if(ripe && animated) cycles.set(field,frames);
    const paint=(i:number)=>{
      if(!frames[i]) {
        const tile=document.createElement("canvas");
        tile.width=width;
        tile.height=height;
        const ink=tile.getContext("2d");
        if(!ink) return;
        drawField(ink,field,stage,i*Math.PI/16);
        frames[i]=tile;
      }
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(frames[i],x,y);
    };
    let visible=false;
    let request=0, last=0;
    function tick(now:number) {
      if (now-last >= (storm ? 49 : 99)) {
        paint(Math.floor(now / (storm ? 50 : 100)) % 32);
        last=now;
      }
      request=mapFrame(tick);
    }
    const sync=()=>{
      cancelMapFrame(request);
      if (!motion.matches && visible) request=mapFrame(tick);
    };
    paint(0);
    if (!animated || !ripe) return;
    const observer=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      sync();
    });
    observer.observe(canvas);
    motion.addEventListener("change",sync);
    return ()=>{
      observer.disconnect();
      motion.removeEventListener("change",sync);
      cancelMapFrame(request);
    };
  },[animated,field,stage,storm]);
  if(!field)return null;
  return <canvas ref={ref} aria-hidden width={field.width*2} height={field.height*2}
    className="pointer-events-none absolute inset-0 h-full w-full object-contain"
    style={{opacity:.88,filter:night?"brightness(.32) saturate(.65)":"saturate(.84)",transition:"filter 1s"}} />;
}
