import type { Weather } from "@/lib/weather";
import { memo, useEffect, useRef } from "react";


// Groves traced in a 1350 × 925 preview. Read just these tiles at native
// resolution, so the ink and individual highlights stay sharp when zoomed.
const groves = [
  [14,90,217,154], [342,22,104,75], [533,0,66,72],
  [590,0,423,118], [1006,0,175,35], [990,73,192,60],
  [1240,177,110,463], [1266,553,42,45],
  [86,490,144,61], [280,680,87,63], [650,811,75,38],
];
const palette = ["#a45223","#cf8729","#842f17","#df9a37","#733815"];
// Landing centres on dry ground, in the same coordinates as the groves.
// The drift starts 14 px left and 26 px above each landing zone.
const landings = [
  [205,206],[227,205],[186,223],[370,99],[410,88],[443,55],
  [567,34],[613,118],[649,102],[709,110],[762,114],[857,83],[917,84],
  [983,66],[1049,137],[1110,140],[1162,133],[1272,229],[1310,316],
  [1326,418],[1330,523],[1301,599],[1327,637],
  [114,550],[157,554],[207,538],[341,735],[688,848],
];

function paintTrees(canvas:HTMLCanvasElement,image:HTMLImageElement,index:number,spring:boolean) {
  const [left,top,w,h] = groves[index];
  const ctx=canvas.getContext("2d");
  if (!ctx) return;
  const {width,height}=canvas;
  ctx.drawImage(image,left*image.naturalWidth/1350,top*image.naturalHeight/925,w*image.naturalWidth/1350,h*image.naturalHeight/925,0,0,width,height);
  const pixels=ctx.getImageData(0,0,width,height);
  const d=pixels.data;
  for(let y=0;y<height;y++) {
    for(let x=0;x<width;x++) {
      const i=(y*width+x)*4;
      const r=d[i],g=d[i+1],b=d[i+2];
      // The ochre hills have a much stronger red channel than olive leaves.
      const coverage=Math.min(1,(g-r+14)/10,(g*.62-b)/13,(g-13)/22);
      if(coverage<=0) { d[i+3]=0; continue; }
      const u=left+x*w/width, v=top+y*h/height;
      const gold=.5+.3*Math.sin(u*.146+v*.061)+.2*Math.cos(v*.19-u*.08);
      if (spring) {
        d[i]=r*.98;
        d[i+1]=g*(1.12+.12*gold);
        d[i+2]=b+g*.18;
        d[i+3]=220*coverage;
        continue;
      }
      d[i]=r*.52+g*(.95+.27*gold);
      d[i+1]=g*(.64+.65*gold);
      d[i+2]=b*.72+g*.14;
      d[i+3]=239*coverage;
    }
  }
  ctx.putImageData(pixels,0,0);
  if (!spring) return;
  // Blossom clusters follow the same swaying alpha mask as the leaves.
  const flowering = [
    // The farm and the west shore.
    [26,120],[54,111],[72,113],[96,110],[121,116],[163,121],
    [149,144],[181,144],[165,165],[198,175],[214,188],[166,194],[150,219],
    // Hills on either side of the lumberyard. Keep its forest unchanged.
    [352,77],[367,78],[392,73],[420,40],[436,37],
    [653,39],[731,76],[873,34],[953,43],
    [1015,6],[1049,9],[1081,5],[1115,12],[1159,16],
    [1007,103],[1037,111],[1057,91],[1065,112],[1102,119],[1136,109],[1168,111],
    // East grove, from the ridge to the southern gate.
    [1255,199],[1272,208],[1301,195],[1326,193],[1307,217],[1342,220],
    [1303,245],[1330,248],[1301,268],[1340,278],[1314,295],[1326,310],
    [1305,328],[1335,342],[1331,374],[1324,393],[1341,417],[1325,453],
    [1340,466],[1328,498],[1346,546],[1338,598],[1329,620],
    [143,519],[702,828],
  ];
  let seed=812+index;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  ctx.save();
  ctx.globalCompositeOperation="source-atop";
  ctx.scale(width/w,height/h);
  for(const [x,y] of flowering) {
    if(x<left || x>left+w || y<top || y>top+h) continue;
    const dense=index!==3 && index!==8 && index!==10;
    const rose=dense && (x+y)%3===0;
    const colours=rose ? ["#d88787bb","#ffd0c3ef","#f4a8a2cc","#984e54aa"]
      : ["#dc9f93ad","#ffedcdca","#e8c1adad","#ab756aab"];
    for(let i=0;i<(dense?46:22);i++) {
      const angle=random()*Math.PI*2;
      const radius=Math.sqrt(random())*10;
      const u=x-left+Math.cos(angle)*radius,v=y-top+Math.sin(angle)*radius*.85;
      for(let j=0;j<7;j++) {
        ctx.fillStyle=colours[j%4];
        ctx.beginPath();
        ctx.arc(u+random()*3-1.5,v+random()*2-1,.28+random()*.56,0,Math.PI*2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

// Grassy clearings on the 1350px reference. Keep clusters away from roads,
// the waterfront and the footprints of upgraded buildings.
const meadows = [
  [20,64],[32,86],[141,46],[175,65],[222,83],[237,113],[268,75],
  [284,146],[247,190],[198,219],[219,233],[197,250],[161,264],[102,290],
  [110,366],[165,364],[238,348],[262,364],[315,369],[353,370],
  [374,124],[392,158],[431,136],[485,129],[549,99],[565,144],[581,221],
  [603,175],[721,113],[818,105],[914,101],[976,94],[1039,148],[1126,161],
  [1195,144],[1234,169],[1206,204],[1299,252],[1275,312],[1264,459],
  [1293,519],[1263,564],[1283,609],[1326,660],[1224,704],[1157,687],
  [1104,741],[1160,777],[1217,796],[1254,841],[1213,884],[1017,758],
  [970,795],[903,814],[852,786],[838,832],[934,859],[1054,826],
  [744,641],[746,707],[807,708],[899,684],[951,660],[907,587],
  [844,493],[795,377],[625,288],[540,196],[708,197],[903,199],[1098,221],
  [1218,321],[1223,429],[1188,503],[1145,526],[982,557],
  [111,548],[182,553],[323,673],[390,711],[479,832],[666,851],[693,865],
];

// Expanded road corridors include shoulders, the market square and both gates.
// Reject the whole tuft if any part of its footprint touches a corridor.
function roadMask(ctx:CanvasRenderingContext2D) {
  ctx.save();
  ctx.scale(.9,.9);
  ctx.strokeStyle="black";
  ctx.lineCap=ctx.lineJoin="round";
  ctx.lineWidth=83;
  ctx.stroke(new Path2D("M37 -10Q61 75 153 94T298 162L365 241 M1324 709Q1411 784 1422 848T1510 926 M380 235Q445 227 493 310L782 530Q848 573 930 575L1093 655L1326 695"));
  ctx.lineWidth=64;
  ctx.stroke(new Path2D("M641 259Q791 190 940 223T1171 262L1294 341Q1366 446 1318 510L1243 610L1260 657 M609 396L800 316L942 281L1182 412L1270 459L1293 544 M828 244L903 297 M924 562L1095 462L1181 421 M1139 444L1230 503L1266 557"));
  ctx.beginPath();
  ctx.arc(1127,555,79,0,Math.PI*2);
  ctx.fill();
  ctx.restore();
}

function meadow(canvas:HTMLCanvasElement,image:HTMLImageElement,flowers:HTMLImageElement) {
  const ctx=canvas.getContext("2d");
  if(!ctx) return;
  const grass=document.createElement("canvas");
  grass.width=1350;
  grass.height=925;
  const ink=grass.getContext("2d");
  if(!ink) return;
  ink.drawImage(image,0,0,1350,925);
  const pixels=ink.getImageData(0,0,1350,925);
  const d=pixels.data;
  for(let i=0;i<d.length;i+=4) {
    const r=d[i],g=d[i+1],b=d[i+2];
    // Warm mid-tone turf only. Leave slate, roofs, cliffs and water alone.
    const turf=Math.min(1,(g-b-15)/16,(26-r+g)/13,(r-g+3)/8,(g-62)/24);
    d[i+3]=Math.max(0,turf)*105;
    d[i]=r*.78;
    d[i+1]=g*1.17;
    d[i+2]=b*.91;
  }
  ink.clearRect(0,0,1350,925);
  roadMask(ink);
  const roads=ink.getImageData(0,0,1350,925).data;
  ink.putImageData(pixels,0,0);
  ctx.setTransform(canvas.width/1350,0,0,canvas.height/925,0,0);
  ctx.clearRect(0,0,1350,925);
  ctx.drawImage(grass,0,0);
  if(!flowers.naturalWidth) return;
  let seed=12345;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const planted=new Set<number>();
  for(const [x,y] of meadows) {
    for(let j=0;j<20;j++) {
      const w=10+Math.floor(random()*7),h=Math.ceil(w*.72);
      const left=Math.round(x+(random()-random())*35-w/2);
      const top=Math.round(y+(random()-random())*17-h);
      if(left<0 || top<0 || left+w>=1350 || top+h>=925) continue;
      const cell=Math.floor((top+h)/6)*200+Math.floor((left+w/2)/10);
      if(planted.has(cell)) continue;
      let turf=0,blocked=false;
      for(let v=top;v<=top+h;v++) for(let u=left;u<=left+w;u++) {
        const a=(v*1350+u)*4+3;
        if(roads[a]) blocked=true;
        if(d[a]>16) turf++;
      }
      if(blocked || turf<.82*(w+1)*(h+1)) continue;
      planted.add(cell);
      ctx.drawImage(flowers,100*Math.floor(random()*5),104,100,72,left,top,w,h);
    }
  }
}

function litter(canvas:HTMLCanvasElement) {
  const ctx=canvas.getContext("2d");
  if(!ctx) return;
  let seed=812;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  ctx.setTransform(canvas.width/1350,0,0,canvas.height/925,0,0);
  ctx.clearRect(0,0,1350,925);
  for(const [x,y] of landings) {
    for(let i=0;i<21;i++) {
      ctx.save();
      ctx.translate(x+(random()-random())*10,y+(random()-random())*4);
      ctx.rotate(random()*Math.PI);
      ctx.fillStyle=palette[Math.floor(random()*palette.length)];
      ctx.globalAlpha=.5+random()*.4;
      ctx.beginPath();
      ctx.ellipse(0,0,.7+random()*.8,.55,0,0,Math.PI*2);
      ctx.fill();
      ctx.restore();
    }
  }
}

export default memo(function SeasonalTrees({animated,weather,spring}:{animated:boolean;weather:Weather;spring:boolean}) {
  const storm=weather==="storm";
  // Keep the displacement in map pixels comparable on short and tall groves.
  const drift=storm ? -178 : weather==="rain" ? -114 : spring ? 76 : 94;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const layer=ref.current;
    if(!layer) return;
    const image=new Image();
    const flowers=new Image();
    const ground=layer.querySelector("canvas")!;
    image.onload=()=>{
      layer.querySelectorAll<HTMLCanvasElement>("[data-grove]").forEach((tile,i)=>paintTrees(tile,image,i,spring));
      if(spring) {
        flowers.onload=flowers.onerror=()=>meadow(ground,image,flowers);
        flowers.src="/sprites/spring/flowers.png";
      }
    };
    image.src="/sprites/map-background.webp";
    if (!spring) litter(ground);
    return ()=>{ image.onload=flowers.onload=flowers.onerror=null; };
  },[spring,animated]);
  return <div ref={ref} aria-hidden className="absolute inset-0 pointer-events-none overflow-hidden">
    <canvas key={spring?"flowers":"leaves"} width={animated ? 2700 : 1350} height={animated ? 1850 : 925} className="absolute inset-0 h-full w-full" />
    {groves.map(([x,y,w,h],i)=><canvas key={i} data-grove="" width={Math.ceil(w*4096/1350)} height={Math.ceil(h*2806/925)}
      className={animated ? "tree-crown absolute origin-bottom" : "absolute"}
      style={{left:x/13.5+"%",top:y/9.25+"%",width:w/13.5+"%",height:h/9.25+"%",
        animationDuration:(storm?1.8:spring?4.7:4)+i%4*.21+"s",animationDelay:-i*.83+"s",
        "--gust":drift/h+"deg"} as React.CSSProperties}/>)}
    {animated && !spring && landings.map(([x,y],i)=><i key={i} className="leilon-leaf absolute motion-reduce:hidden"
      style={{left:(x-14)/13.5+"%",top:(y-26)/9.25+"%",
        background:palette[i%5],animationDuration:(storm?3:7)+i%5+"s",animationDelay:-i*1.37+"s"}} />)}
  </div>;
});
