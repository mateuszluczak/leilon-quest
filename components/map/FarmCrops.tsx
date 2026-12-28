import { mapFrame, cancelMapFrame } from "./mapFrames";
import { useEffect, useRef } from "react";

// Furrows in the 333 × 196 farm sprite, back to front, inside the fence.
const rows = [
  [156,63,260,26], [164,72,285,29], [173,81,296,38],
  [182,90,308,46], [193,98,318,55], [224,99,320,66],
  [268,95,320,77], [303,94,320,88],
];

function drawField(ctx:CanvasRenderingContext2D, ripe:boolean, phase:number) {
  let seed=139;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  ctx.setTransform(2,0,0,2,-300,-12);
  ctx.lineCap="round";
  for(const [x0,y0,x1,y1] of rows) {
    for(let x=x0;x<x1;x+=ripe ? 1.1+rand() : 6+rand()*2) {
      const y=y0+(y1-y0)*(x-x0)/(x1-x0)+rand()*2-1;
      const h=ripe ? 10+rand()*5 : 3+rand()*2;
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
        ctx.strokeStyle=ripe?"#5c3619":"#233015";
        ctx.stroke();
        ctx.lineWidth=1;
        ctx.strokeStyle=ripe ? (side?"#aa772f":"#d6a64d") : (side?"#759336":"#acbd56");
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

export default function FarmCrops({animated,ripe,night,storm}:{animated:boolean;ripe:boolean;night:boolean;storm:boolean}) {
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current;
    const ctx=canvas?.getContext("2d");
    if(!canvas || !ctx) return;
    const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
    // Cache only the field, so each wind frame costs a single small blit.
    const frames:HTMLCanvasElement[]=[];
    const paint=(i:number)=>{
      if(!frames[i]) {
        const tile=document.createElement("canvas");
        tile.width=350;
        tile.height=196;
        const ink=tile.getContext("2d");
        if(!ink) return;
        drawField(ink,ripe,i*Math.PI/16);
        frames[i]=tile;
      }
      ctx.clearRect(300,12,350,196);
      ctx.drawImage(frames[i],300,12);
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
  },[animated,ripe,storm]);
  return <canvas ref={ref} aria-hidden width={666} height={392}
    className="pointer-events-none absolute inset-0 h-full w-full object-contain"
    style={{opacity:.88,filter:night?"brightness(.32) saturate(.65)":"saturate(.84)",transition:"filter 1s"}} />;
}
