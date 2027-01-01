"use client";

import { mapFrame, cancelMapFrame } from "./mapFrames";
import { citizenVoice } from "@/lib/citizen-voices";
import { useTranslation } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { encounters } from "./encounters";
import SelectionArrow from "./SelectionArrow";
import CitizenStatusBadge from "@/components/hud/CitizenStatusBadge";
import { usePortraitUrl } from "@/lib/sseClient";
import type { AudioScene } from "@/lib/city-audio";
import type { MapSettings } from "@/lib/types";
import type { WalkerProfile } from "@/lib/walkers";

type Target = { sprite: HTMLElement; people: WalkerProfile[]; key?: string };
export type TrackResident = (id: number | null) => boolean;
type Props = {
  trackerRef: React.RefObject<TrackResident | null>;
  profiles?: MapSettings["walkerProfiles"];
  candidates?: MapSettings["walkerCandidates"];
  lines?: MapSettings["walkerLines"];
  scene: AudioScene;
  follow: (dx: number, dy: number, elapsed: number, dt: number) => void;
};

function CitizenRow({person}: {person: WalkerProfile}) {
  const tr = useTranslation();
  const portrait = usePortraitUrl(person.portrait);
  const [failed, setFailed] = useState(false);
  return <div className="flex items-center gap-3 p-4">
    <div className="flex size-14 shrink-0 items-center justify-center rounded-full overflow-hidden border border-[#99773c] bg-[#e6d3ad] text-[#755427]"
      style={{fontFamily:"var(--font-cinzel),serif"}}>
      {portrait && !failed ? <img src={portrait} alt="" onError={()=>setFailed(true)} className="size-full object-cover" />
        : person.name.split(" ").map(s=>s[0]).slice(0,2).join("")}
    </div>
    <div className="min-w-0">
      <h2 className="civic-modal-title" style={{fontSize:16, margin:"0 0 3px",overflowWrap:"anywhere"}}>{person.name}</h2>
      <p className="civic-modal-subtitle">{tr.race(person.race)} · {tr.age(person.age)}</p>
      {person.role && <p className="civic-modal-subtitle mt-1 break-words">{tr.individual(person.role, person.gender)}</p>}
      <div className="mt-2 flex items-center flex-wrap gap-2">
        <CitizenStatusBadge gender={person.gender} status={person.status} />
      </div>
    </div>
  </div>;
}

export function ResidentCard({card,people,close,position}: {
  card?: React.RefObject<HTMLElement | null>; people: WalkerProfile[]; close: () => void; position: React.CSSProperties;
}) {
  const tr = useTranslation();
  return (
      <aside ref={card} data-resident-card aria-label={tr("Following citizen")} onMouseDown={e=>e.stopPropagation()}
        className="absolute left-0 top-0 z-30 w-[304px] max-w-[calc(100%-16px)] cursor-default pr-6"
        style={{...position, background:"var(--civic-parchment)", color:"var(--civic-ink)",
          clipPath:"var(--civic-sheet-edge)", font:"14px/1.5 var(--font-im-fell),Georgia,serif"}}>
        <div className="absolute right-2 top-2">
          <button type="button" className="civic-modal-close cursor-pointer" style={{width:26,height:26}}
            aria-label={tr("Stop following")} onClick={close}><X size={15}/></button>
        </div>
        <div className="divide-y divide-[var(--civic-border)]">
          {people.map(person=><CitizenRow key={person.id} person={person} />)}
        </div>
      </aside>
  );
}

function visible(sprite: HTMLElement) {
  return sprite.isConnected && sprite.style.opacity !== "0" && sprite.parentElement?.style.opacity !== "0";
}

// Read bounds instead of letting transparent sprite sheets block map gestures.
export default function WalkerTooltip({trackerRef, profiles, candidates, lines, scene, follow}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const nextMeeting = useRef(0);
  const assigned = useRef(new WeakMap<HTMLElement, WalkerProfile[]>());

  useEffect(() => {
    const tip = ref.current;
    const map = tip?.parentElement;
    if (!tip || !map) return;
    let timer = 0;
    let x = 0, y = 0;
    let press: { x: number; y: number; hit: Target; dragged: boolean } | null = null;
    const hide = () => {
      map.style.removeProperty("cursor");
      clearTimeout(timer);
      timer = 0;
      tip.hidden = true;
    };
    function peopleFor(sprite: HTMLElement) {
      const {walker, resident} = sprite.dataset;
      if (walker && profiles?.[walker]) return [profiles[walker]];
      if (!resident || !candidates?.[resident]?.length) return [];
      const pool = candidates[resident];
      const saved = assigned.current.get(sprite);
      if (saved) {
        const updated = saved.map(person => pool.find(p => p.id === person.id));
        if (updated.every((p): p is WalkerProfile => !!p)) return updated;
        assigned.current.delete(sprite);
      }
      const used = new Set<number>();
      for (const other of map!.querySelectorAll<HTMLElement>("[data-resident]")) {
        if (other !== sprite) assigned.current.get(other)?.forEach(p => used.add(p.id));
      }
      const available = pool.filter(person => !used.has(person.id));
      const people: WalkerProfile[] = [];
      while (available.length && people.length < (resident === "tavern" ? 2 : 1)) {
        people.push(...available.splice(Math.floor(Math.random()*available.length), 1));
      }
      if (people.length) assigned.current.set(sprite, people);
      return people;
    }
    // Give each pedestrian an identity before hover. Use the same assignment
    // for the tooltip and pace, including residents rotating into new slots.
    function bindPace(actor: HTMLElement) {
      const sprite = actor.matches(".torver-smith") ? actor as HTMLElement : actor.querySelector<HTMLElement>("[data-walker],[data-resident]");
      if (!sprite) return;
      const people = peopleFor(sprite);
      if (sprite.dataset.resident === "adult" && people[0]) {
        const {id,gender}=people[0];
        if(actor.dataset.residentId!==String(id)||actor.dataset.residentGender!==gender){
          const sheet=(gender==="female"?3:5)+(Math.random()<.5?0:1);
          actor.dataset.residentId=String(id);
          actor.dataset.residentGender=gender;
          actor.dataset.residentSheet=String(sheet);
          actor.style.setProperty("--adult-sheet",`url(/sprites/buildings-workers/residential-${sheet}.png)`);
        }
      }
      actor.toggleAttribute("data-exhausted", people.some(p => p.status === "exhausted"));
      actor.toggleAttribute("data-halfling", people.length === 1 && people[0].race === "halfling");
      actor.toggleAttribute("data-female-worker", people[0]?.gender === "female");
    }
    const world = map.querySelector("[data-map-world]");
    world?.querySelectorAll<HTMLElement>("[data-pedestrian],.torver-smith").forEach(bindPace);
    const arrivals = new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (!(node instanceof HTMLElement)) continue;
        if (node.matches("[data-pedestrian],.torver-smith")) bindPace(node);
        else node.querySelectorAll<HTMLElement>("[data-pedestrian],.torver-smith").forEach(bindPace);
      }
    });
    const stopMeetings = world && encounters(world, map, peopleFor, nextMeeting, scene);
    if (world) arrivals.observe(world, {childList: true, subtree: true});

    trackerRef.current = id => {
      if (id === null) { setTarget(null); return false; }
      for (const sprite of map.querySelectorAll<HTMLElement>("[data-walker],[data-resident]")) {
        const people = peopleFor(sprite);
        if (!people.some(person => person.id === id) || !visible(sprite)) continue;
        const actor = sprite.closest<HTMLElement>("[data-pedestrian]") ?? sprite;
        if (!sprite.getBoundingClientRect().width || getComputedStyle(actor).visibility === "hidden") continue;
        const key = sprite.dataset.walker;
        const voice = key ?? citizenVoice(sprite.dataset.resident, people[0].gender, lines ?? {});
        scene.speak?.(people.map(person => person.id).join(","), voice ?? "", voice ? lines?.[voice] ?? [] : [], people[0].status === "exhausted");
        setTarget({sprite, people, key});
        return true;
      }
      return false;
    };
    const hitAt = (x: number, y: number) => {
      for (const sprite of map.querySelectorAll<HTMLElement>("[data-walker],[data-resident]")) {
        const key = sprite.dataset.walker;
        if (!visible(sprite)) continue;
        const rect = sprite.getBoundingClientRect();
        // Torver's sheet includes empty rows above and below the hammer swing.
        const top = rect.top + rect.height * (key === "torver" ? 0.33 : 0.08);
        const bottom = key === "torver" ? rect.top + rect.height * 0.66 : rect.bottom;
        if (!rect.width || x < rect.left - 3 || x > rect.right + 3 || y < top - 3 || y > bottom + 3) continue;
        const people = peopleFor(sprite);
        if (people.length) return { people, sprite, key, rect, top, bottom };
      }
    };
    const check = () => {
      timer = 0;
      const hit = hitAt(x, y);
      if (!hit) return hide();
      map.style.cursor = "pointer";
      const { people, rect, top, bottom } = hit;
      if (hit.sprite === target?.sprite) { tip.hidden = true; return; }
      const bounds = map.getBoundingClientRect();
      tip.textContent = people.map(p=>p.name).join(" & ");
      tip.hidden = false;
      const left = rect.left - bounds.left + (rect.width - tip.offsetWidth) / 2;
      tip.style.left = Math.max(4, Math.min(left, bounds.width - tip.offsetWidth - 4)) + "px";
      const above = top - bounds.top - tip.offsetHeight - 6;
      tip.style.top = (above < 0 ? bottom - bounds.top + 6 : above) + "px";
      timer = window.setTimeout(check, 50);
    };
    // Lock onto the moving sprite at press time, including over buildings.
    const down = (event: PointerEvent) => {
      hide();
      press = null;
      if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element)
        || !event.target.closest("[data-map-world]")) return;
      const hit = hitAt(event.clientX, event.clientY);
      if (hit) press = { hit, x: event.clientX, y: event.clientY, dragged: false };
      else setTarget(null);
    };
    const click = (event: MouseEvent) => {
      const start = press;
      press = null;
      if (!start || !event.detail) return;
      event.stopPropagation();
      event.preventDefault();
      if (!start.dragged && Math.hypot(event.clientX-start.x, event.clientY-start.y) <= 5) {
        hide();
        const {key, sprite, people} = start.hit;
        if (target?.sprite !== sprite) setTarget({key, sprite, people});
        const voice = key ?? citizenVoice(sprite.dataset.resident, people[0].gender, lines ?? {});
        scene.speak?.(people.map(person => person.id).join(","), voice ?? "", voice ? lines?.[voice] ?? [] : [], people[0].status === "exhausted");
      }
    };
    const cancel = () => { press = null; hide(); };
    const move = (event: PointerEvent) => {
      if (press && Math.hypot(event.clientX-press.x, event.clientY-press.y) > 5) {
        press.dragged = true;
        setTarget(null);
      }
      if (event.pointerType !== "mouse" || event.buttons || card.current?.contains(event.target as Node)) return hide();
      x = event.clientX;
      y = event.clientY;
      if (!timer) timer = window.setTimeout(check, 16);
    };
    map.addEventListener("pointermove", move);
    map.addEventListener("pointerleave", hide);
    map.addEventListener("pointerdown", down, true);
    map.addEventListener("pointercancel", cancel);
    map.addEventListener("click", click, true);
    return () => {
      hide();
      trackerRef.current = null;
      stopMeetings?.();
      arrivals.disconnect();
      map.removeEventListener("pointermove", move);
      map.removeEventListener("pointerleave", hide);
      map.removeEventListener("pointerdown", down, true);
      map.removeEventListener("pointercancel", cancel);
      map.removeEventListener("click", click, true);
    };
  }, [profiles, candidates, lines, scene, target, trackerRef]);

  const pool = target?.key ? [profiles?.[target.key]] : candidates?.[target?.sprite.dataset.resident ?? ""];
  const people = target?.people.map(previous => pool?.find(p => p?.id === previous.id))
    .filter((person): person is WalkerProfile => !!person) ?? [];
  const active = people.length > 0;
  useEffect(() => {
    const panel = card.current;
    const map = panel?.parentElement;
    if (!target || !map || !panel || !active) return;
    target.sprite.setAttribute("data-followed", "true");
    let frame = 0;
    const start = performance.now();
    let last = start;
    const tick = (now: number) => {
      const {sprite} = target;
      const rect = sprite.getBoundingClientRect();
      if (!visible(sprite) || !rect.width || !panel.isConnected) return setTarget(null);
      frame = mapFrame(tick);
      if (now-last < 24) return;
      const bounds = map.getBoundingClientRect();
      const x = rect.left + rect.width/2 - bounds.left;
      const y = rect.top + rect.height/2 - bounds.top;
      follow(x-bounds.width/2, y-bounds.height/2, now-start, now-last);
      last = now;
      if (marker.current) {
        const head = y - rect.height * (target.key === "torver" ? .16 : .44);
        marker.current.style.transform = `translate(${Math.round(x-10)}px,${Math.round(head-24)}px)`;
        marker.current.style.visibility = "visible";
      }
      const gap = rect.width/2 + 24;
      const left = x + gap + panel.offsetWidth < bounds.width - 8 ? x+gap : x-gap-panel.offsetWidth;
      const top = Math.min(bounds.height-panel.offsetHeight-8, y-panel.offsetHeight/2);
      panel.style.transform = `translate(${Math.round(Math.max(8,left))}px,${Math.round(Math.max(8,top))}px)`;
      panel.style.visibility = "visible";
    };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setTarget(null); };
    window.addEventListener("keydown", escape);
    frame = mapFrame(tick);
    return () => {
      target.sprite.removeAttribute("data-followed");
      window.removeEventListener("keydown", escape);
      cancelMapFrame(frame);
    };
  }, [target, follow, active]);

  return <>
    <div hidden ref={ref} role="tooltip"
      className="pointer-events-none absolute z-50 whitespace-nowrap rounded-sm border border-[#c8a84b]/60 bg-[#17110c]/95 px-1.5 py-0.5 text-[9px] text-[#f0dfbb] shadow-md"
      style={{fontFamily:"var(--font-cinzel), Georgia, serif"}} />
    {active && <div ref={marker} aria-hidden="true" className="absolute left-0 top-0 pointer-events-none z-20"
      style={{visibility:"hidden"}}>
      <SelectionArrow />
    </div>}
    {active && (
      <ResidentCard card={card} people={people} close={()=>setTarget(null)} position={{visibility:"hidden"}} />
    )}
  </>;
}
