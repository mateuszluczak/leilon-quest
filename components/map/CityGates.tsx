import type { AudioScene } from "@/lib/city-audio";
import walls from "./walls.json";

// Native terrain pixels. The portcullises are part of the wall texture.
const gates = [
  { id:"south", x:1139, y:676, arch:"M0 87 L0 50 C1 15 58 -18 58 22 L58 53 Z",
    hit:"polygon(0 41%, 37% 41%, 56% 30%, 56% 0, 100% 0, 100% 67%, 0 100%)" },
  { id:"north", x:3471, y:1788, arch:"M0 86 L0 49 C1 15 56 -18 56 21 L56 52 Z",
    hit:"polygon(6% 46%, 44% 46%, 55% 34%, 55% 0, 100% 0, 100% 70%, 6% 100%)" },
];

const traffic = new WeakMap<HTMLElement,Set<HTMLElement>>();
export function gatePassage(actor: HTMLElement) {
  // The wagon is longer and approaches faster than a pedestrian.
  const range = actor.dataset?.resident === "market" ? 188 : 128;
  let current: HTMLElement | null = null;
  let nearby: typeof gates[number] | undefined;
  return (x=0,y=0) => {
    const next = gates.find(g => (x-g.x-29)**2 + (y-g.y-70)**2 < range*range);
    if (next === nearby) return;
    nearby = next;
    if (current) {
      const group = traffic.get(current)!;
      group.delete(actor);
      if (!group.size) {
        current.style.removeProperty("--lift");
        current.style.removeProperty("--travel");
      }
    }
    current = next ? actor.closest("[data-map-world]")?.querySelector<HTMLElement>(`[data-portcullis="${next.id}"]`) ?? null : null;
    if (!current) return;
    const group = traffic.get(current) ?? new Set<HTMLElement>();
    group.add(actor);
    traffic.set(current,group);
    current.style.setProperty("--travel","1650ms");
    current.style.setProperty("--lift","-100%");
  };
}

export function Portcullises({level,scene}:{level:number;scene?:AudioScene}) {
  if (level !== 2 && level !== 3) return null;
  const wall = walls[level];
  return gates.map(({id,x,y,arch}) => <div key={id} aria-hidden data-portcullis={id}
    className="absolute pointer-events-none overflow-hidden"
    style={{left:x,top:y,width:60,height:88,clipPath:`path('${arch}')`,
      background:"linear-gradient(150deg,#100f0e 45%,#221e1b 61%,#62564b 69%,#39342e)"}}>
    <div className="absolute inset-0 motion-safe:transition-transform motion-safe:ease-in-out motion-reduce:transition-none"
      onTransitionStart={e=>{
        if(e.propertyName==="transform") scene?.moveGate?.({x:x+29,y:y+70},!!e.currentTarget.parentElement?.style.getPropertyValue("--lift"));
      }}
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
  south: {left:960,top:480,path:"M33 323 V204 L26 188 V151 L57 118 H118 L151 150 V158 L225 123 V94 L216 84 V50 L249 18 H309 L341 51 V85 L334 94 V195 L288 244 H274 L255 229 V242 L237 249 V218 C237 178 180 211 179 246 V283 L143 302 L113 336 Z"},
  north: {left:3270,top:1580,path:"M72 339 V219 L64 211 V178 L98 144 H156 L184 171 L217 141 V103 L208 92 V53 L241 24 H302 L334 54 V91 L327 101 V202 L281 250 H262 L257 260 V229 C257 190 202 223 201 257 V294 L182 305 L144 348 Z"},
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
