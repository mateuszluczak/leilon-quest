"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { holdsWorkerSlot } from "@/lib/names";
import { isWorker } from "@/lib/traits";
import { tradeForBuilding, tradeLevel } from "@/lib/trades";
import type { CitizenWithDetails } from "@/lib/types";
import { useCityUpdate } from "@/lib/sseClient";

export default function StaffEditor({id,capacity,locked,ruined,onAction}:{
  id:string;
  capacity:number;
  locked:boolean;
  ruined:boolean;
  onAction:(url:string, body:object)=>Promise<void>;
}) {
  const tr=useTranslation();
  const pl=tr.language==="pl";
  const [people,setPeople]=useState<CitizenWithDetails[]>();
  const [error,setError]=useState(false);
  const [busy,setBusy]=useState(false);
  const [candidate,setCandidate]=useState("");
  const request=useRef(0);
  const load=useCallback(async()=>{
    const version=++request.current;
    try {
      const res=await fetch("/api/citizens",{cache:"no-store"});
      if(!res.ok) throw Error();
      const data=await res.json();
      if(version===request.current) {
        setPeople(data.citizens);
        setError(false);
      }
    } catch { if(version===request.current) setError(true); }
  },[]);
  useEffect(()=>{void load()},[load]);
  useCityUpdate(load);
  if(error) return <button onClick={load}>{pl?"Nie udało się pobrać obsady. Spróbuj ponownie.":"Failed to load staff. Retry."}</button>;
  if(!people) return <p>{tr("Loading citizens…")}</p>;

  const trade=tradeForBuilding(id);
  const name=(c:CitizenWithDetails)=>(c.firstName+" "+c.lastName).trim();
  const assigned=people.filter(c=>c.buildingId===id && c.status!=="dead");
  const occupied=assigned.filter(holdsWorkerSlot).length;
  const free=people.filter(c=>!c.buildingId && isWorker(c) &&
    (c.role==="notable" ? id!=="palisade" : capacity>occupied))
    .sort((a,b)=>(trade ? b[trade.field]-a[trade.field] : 0) || name(a).localeCompare(name(b)));
  const selected=free.find(c=>String(c.id)===candidate);
  async function change(c:CitizenWithDetails) {
    setBusy(true);
    try {
      await onAction("/api/admin/citizens/"+c.id,c.buildingId ? {action:"unassign"} : {action:"assign",buildingId:id});
      setCandidate("");
      await load();
    } finally {setBusy(false)}
  }
  function details(c:CitizenWithDetails) {
    const role=c.role==="notable" ? tr.individual(c.npcRole||"Notable",c.gender) :
      trade ? tr(tradeLevel(c[trade.field]).name) : tr("Citizen");
    const state=c.draft ? tr("Draft") : c.away ? tr.individual("Away",c.gender) : c.offDuty ?
      tr("Off duty · 1 day") : c.status==="healthy" ? null : tr.individual(c.status==="injured"?"Injured":"Exhausted",c.gender);
    return state ? role+" · "+state : role;
  }
  function row(c:CitizenWithDetails) {
    return <div key={c.id} data-controls className="justify-between border-b border-stone-800 pb-2">
      <div className="min-w-0 flex-1">{name(c)}
        <small className="block text-stone-400">{details(c)}</small>
      </div>
      <button disabled={busy || locked} onClick={()=>change(c)}>
        {tr("Unassign")}
      </button>
    </div>;
  }
  return <>
    <section>
      <h3>{pl?"Obsada":"Staff"}{capacity>0 && ` · ${occupied} / ${capacity} ${pl?"miejsc pracowniczych":"worker slots"}`}</h3>
      {locked && <p>{pl?"Do końca budowy nie można zwalniać budowniczych.":"Builders are locked until construction ends."}</p>}
      {ruined ? <p>{pl?"Ruiny nie przyjmują nowych pracowników.":"Ruins cannot receive new workers."}</p> : <div data-controls className="mb-4">
        <select aria-label={pl?"Wolni mieszkańcy":"Available citizens"} disabled={!free.length || busy}
          value={selected ? candidate : ""} onChange={e=>setCandidate(e.target.value)}>
          <option value="">{pl?"Wolni mieszkańcy":"Available citizens"} · {free.length}</option>
          {free.map(c=><option key={c.id} value={c.id}>{name(c)} · {details(c)}</option>)}
        </select>
        <button disabled={!selected || busy} onClick={()=>selected && change(selected)}>{tr("Assign")}</button>
      </div>}
      {assigned.length ? assigned.map(row) : <p>{tr("No workers assigned")}</p>}
    </section>
  </>;
}
