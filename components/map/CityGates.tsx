import type { AudioScene } from "@/lib/city-audio";
import walls from "./walls.json";

// Native terrain pixels. The portcullises are part of the wall texture.
const gates = [
  { id:"south", x:1139, y:676, arch:"M0 92 L0 50 C1 15 58 -18 58 22 L58 58 Z",
    hit:"polygon(0 41%, 37% 41%, 56% 30%, 56% 0, 100% 0, 100% 67%, 0 100%)" },
  { id:"north", x:3471, y:1788, arch:"M0 92 L0 49 C1 15 56 -18 56 21 L56 58 Z",
    hit:"polygon(6% 46%, 44% 46%, 55% 34%, 55% 0, 100% 0, 100% 70%, 6% 100%)" },
];

const passages = [
  ...gates.map(g=>({id:g.id,x:g.x+29,y:g.y+70})),
  {id:"souls",x:3405,y:680},
];
const traffic = new WeakMap<HTMLElement,Set<HTMLElement>>();
export function gatePassage(actor: HTMLElement, scene?:AudioScene|null) {
  // The wagon is longer and approaches faster than a pedestrian.
  const range = actor.dataset?.resident === "market" ? 188 : 128;
  let current: HTMLElement | null = null;
  let nearby: typeof passages[number] | undefined;
  return (x=0,y=0) => {
    const next = passages.find(g => (x-g.x)**2 + (y-g.y)**2 < range*range);
    if (next === nearby) return;
    const previous=nearby;
    nearby = next;
    if (current) {
      const group = traffic.get(current)!;
      group.delete(actor);
      if (!group.size) {
        if(previous && current.isConnected) scene?.moveGate?.(previous,false,previous.id==="souls"?"souls":"main");
        current.style.removeProperty("--swing");
        current.style.removeProperty("--lift");
        current.style.removeProperty("--travel");
      }
    }
    current = next ? actor.closest("[data-map-world]")?.querySelector<HTMLElement>(`[data-portcullis="${next.id}"]`) ?? null : null;
    if (!current || !next) return;
    const group = traffic.get(current) ?? new Set<HTMLElement>();
    if (!group.size) scene?.moveGate?.(next,true,next.id==="souls"?"souls":"main");
    group.add(actor);
    traffic.set(current,group);
    if (next?.id==="souls") {
      current.style.setProperty("--swing","rotateY(-84deg)");
      return;
    }
    current.style.setProperty("--travel","1650ms");
    current.style.setProperty("--lift","-100%");
  };
}

export function Portcullises({level}:{level:number}) {
  if (level !== 2 && level !== 3) return null;
  const wall = walls[level];
  return gates.map(({id,x,y,arch}) => <div key={id} aria-hidden data-portcullis={id}
    className="absolute pointer-events-none overflow-hidden"
    style={{left:x,top:y,width:60,height:93,clipPath:`path('${arch}')`,
      // The sill follows the road at dy/dx = -0.58. Sample nearby paving at native scale.
      background:"linear-gradient(150deg,#100f0e 40%,#140f0bf5 46%,#17110dc7 52%,#19120e70 63%,transparent 70%), url(/sprites/map-background.webp) -1178px -721px no-repeat"}}>
    <div className="absolute inset-0 motion-safe:transition-transform motion-safe:ease-in-out motion-reduce:transition-none"
      style={{transitionDuration:"var(--travel,1150ms)",transform:"translateY(var(--lift,0%))",clipPath:`path('${arch}')`,
        background:`url(/sprites/palisade-${level}.webp) ${wall.left-x}px ${wall.top-y}px no-repeat`}} />
  </div>);
}

export function GateButtons({pl,onOpen}:{pl:boolean;onOpen?:(rect:DOMRect,point:{x:number;y:number})=>void}) {
  return gates.map(({id,x,y,hit}) => {
    const title = id==="north" ? (pl?"Brama Północna":"North Gate") : (pl?"Brama Południowa":"South Gate");
    return <button key={id} type="button" aria-label={title} title={title}
      className="absolute cursor-pointer"
      style={{left:x-150,top:y-178,width:312,height:304,clipPath:hit}}
      onMouseDown={e=>e.stopPropagation()}
      onClick={e=>{e.stopPropagation();onOpen?.(e.currentTarget.getBoundingClientRect(),{x:x+24,y:y-60});}}/>;
  });
}

// Trace the two tower silhouettes and the underside of each arch in terrain
// pixels. The western tower is partly baked into the base terrain at level II.
const fronts = {
  south: {left:960,top:480,path:"M33 323 V204 L26 188 V151 L57 118 H118 L151 150 V158 L225 123 V94 L216 84 V50 L249 18 H309 L341 51 V85 L334 94 V195 L288 244 H274 L255 229 V242 L237 254 V218 C237 178 180 211 179 246 V288 L143 302 L113 336 Z"},
  north: {left:3270,top:1580,path:"M72 339 V219 L64 211 V178 L98 144 H156 L184 171 L217 141 V103 L208 92 V53 L241 24 H302 L334 54 V91 L327 101 V202 L281 250 H262 L257 266 V229 C257 190 202 223 201 257 V300 L182 305 L144 348 Z"},
};

export function GateFronts({level,night,winter}:{level:number;night:boolean;winter:boolean}) {
  if (level !== 2 && level !== 3) return null;
  const wall = walls[level];
  return gates.map(({id,y}) => {
    const {left,top,path} = fronts[id as keyof typeof fronts];
    const terrain = `url(/sprites/map-background.webp) -${left}px -${top}px no-repeat`;
    const stone = `url(/sprites/palisade-${level}.webp) ${wall.left-left}px ${wall.top-top}px no-repeat`;
    const snow = winter ? `url(/sprites/terrain-snow.webp) -${left}px -${top}px no-repeat, ` : "";
    return <div key={id} aria-hidden className="absolute pointer-events-none"
      style={{left,top,width:350,height:350,zIndex:y+83,clipPath:`path('${path}')`,
        background:snow+stone+", "+terrain}}>
      <div className="absolute inset-0 transition-opacity duration-1000"
        style={{background:"rgba(7,7,10,.73)",opacity:night?1:0}}/>
    </div>;
  });
}

// The little door is painted into the wicket sprite. Use identical cut lines
// for the moving leaf and the hole in the foreground wall.
export function SoulsGate({level,night,winter}:{
  level:number; night:boolean; winter:boolean;
}) {
  if(level!==1 && level!==2 && level!==3)return null;
  const stone=level===3;
  const aperture=stone
    ? "M114 108 V81 C114 69 136 74 136 91 V118 Z"
    : "M113 55 L138 65 V109 L113 98 Z";
  const face=stone
    ? "M29 0 H102 L104 8 L117 13 L129 11 L165 22 L171 36 L192 45 L218 57 L218 157 L136 118 L114 108 L29 70 Z"
    : "M29 0 H99 L112 13 L146 36 L173 47 L213 68 L213 139 L138 109 L113 98 L29 55 Z";
  const wicket=`url(/sprites/souls-${stone?"stone":"wood"}.webp) 0 0 no-repeat`;
  const wall=walls[level];
  const texture=`url(/sprites/palisade-${level}.webp) ${wall.left-3280}px ${wall.top-570}px no-repeat`;
  const snow=winter?"url(/sprites/terrain-snow.webp) -3280px -570px no-repeat, ":"";
  const box={left:3280,top:570,width:225,height:165};
  return <>
    <div aria-hidden data-portcullis="souls" className="absolute pointer-events-none"
      style={{...box,filter:night?"brightness(.32)":undefined,clipPath:`path('${aperture}')`,background:"linear-gradient(24deg,#928060 20%,#352b20 31%,#140f0b 46%)"}}>
      <div className="absolute inset-0 motion-safe:transition-transform motion-safe:ease-in-out motion-reduce:transition-none"
          style={{background:wicket,clipPath:`path('${aperture}')`,transformOrigin:"114px 100px",
          transform:"perspective(220px) var(--swing,rotateY(0deg))",transitionDuration:"1050ms"}}/>
    </div>
    <div aria-hidden data-souls-mask className="absolute pointer-events-none"
      style={{...box,zIndex:stone?684:675,clipPath:`path(evenodd, '${face} ${aperture}')`,
        background:snow+wicket+", "+texture+", url(/sprites/map-background.webp) -3280px -570px no-repeat"}}>
      <div className="absolute inset-0 transition-opacity duration-1000"
        style={{background:"rgba(7,7,10,.73)",opacity:night?1:0}}/>
    </div>
  </>;
}
