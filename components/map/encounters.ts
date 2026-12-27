import type { AudioScene } from "@/lib/city-audio";
import type { WalkerProfile } from "@/lib/walkers";

export function encounters(world: Element, map: HTMLElement, identify: (sprite:HTMLElement)=>WalkerProfile[], next: {current:number}, scene: AudioScene) {
  let finish: (()=>void) | undefined;
  let timeout = 0;
  if (!next.current) next.current = Date.now()+5000;
  const interval = window.setInterval(()=>{
    if (document.hidden || Date.now()<next.current) return;
    const bounds = map.getBoundingClientRect();
    const rectWorld = world.getBoundingClientRect();
    const scale = rectWorld.width / 4096;
    if (!scale) return;
    const actors = Array.from(world.querySelectorAll<HTMLElement>("[data-social]")).flatMap(actor=>{
      const sprite = actor.querySelector<HTMLElement>("[data-walker],[data-resident]");
      if (!sprite || actor.style.opacity==="0" || sprite.hasAttribute("data-followed")) return [];
      const rect = sprite.getBoundingClientRect();
      const x = rect.left + rect.width/2, y = rect.bottom;
      if (!rect.width || x<bounds.left+30 || x>bounds.right-30 || rect.top<bounds.top+32 || y>bounds.bottom) return [];
      const [person] = identify(sprite);
      return person ? [{actor,person,x,y,guard:sprite.dataset.resident==="barracks"}] : [];
    }).sort((a,b)=>a.x-b.x);
    const pairs = actors.flatMap((a,i)=>actors.slice(i+1).filter(b=>{
      const dx = (b.x-a.x)/scale;
      return a.person.id!==b.person.id && dx>=22 && dx<=83 && Math.abs(a.y-b.y)<34*scale;
    }).map(b=>[a,b]));
    if (!pairs.length) return;
    const pair = pairs.find(([a,b])=>a.person.spouseId===b.person.id || b.person.spouseId===a.person.id)
      ?? pairs[Math.floor(Math.random()*pairs.length)];
    scene.conversation = {
      x: ((pair[0].x + pair[1].x)/2 - rectWorld.left)/scale,
      y: ((pair[0].y + pair[1].y)/2 - rectWorld.top)/scale,
      sound: "conversation", volume: .29, rate: .94 + Math.random()*.12,
    };
    pair.forEach(({actor,guard},i)=>{
      actor.dataset.chatting = "true";
      actor.style.setProperty("--chat-facing",(i===1)!==guard?"-1":"1");
    });
    next.current = Date.now()+30000+Math.random()*30000;
    finish = ()=>{
      for (const {actor} of pair) {
        delete actor.dataset.chatting;
        actor.style.removeProperty("--chat-facing");
      }
      scene.conversation = undefined;
      finish = undefined;
    };
    timeout = window.setTimeout(finish,4200);
  },500);
  return ()=>{clearInterval(interval);clearTimeout(timeout);finish?.();};
}
