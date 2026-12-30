"use client";
import { ResourceIcon } from "@/components/hud/CityIcons";
import { unavailable, consequences, eventPool, type EventPool } from "@/lib/event-details";
import { useCallback, useEffect, useRef, useState } from "react";
import { Dices, Check, Shield, Heart } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import type { EventView } from "@/lib/city-events";
import { formatHarptosDate } from "@/lib/harptos";
import { useCityUpdate } from "@/lib/sseClient";

export function ProposalSummary({proposal}:{proposal:NonNullable<EventView["current"]>["proposal"]}) {
  const tr=useTranslation();
  const pl=tr.language==="pl";
  return <>
          <h3 className="my-3 text-xl font-semibold">{proposal.title[tr.language]}</h3>
          <p className="mb-2 text-sm text-stone-300">{consequences[proposal.key]?.[tr.language]}</p>
          {proposal.key==="wedding" ? <p>{proposal.people.map(c=>c.name).join(pl?" i ":" and ")}</p>
            : proposal.baby ? <>
              <p>{proposal.baby.firstName} {proposal.baby.lastName} · {tr.race(proposal.baby.race)} · {proposal.baby.gender==="female" ? (pl?"córka":"daughter") : (pl?"syn":"son")}</p>
              <p>{pl?"Rodzice":"Parents"} — {proposal.people.map(c=>c.name).join(pl?" i ":" and ")}</p>
            </> : proposal.people.length > 0 && <p>{proposal.people.map(c=>c.name).join(", ")} · {tr("Off duty · 1 day")}</p>}
          <div className="flex flex-wrap gap-3">{Object.entries(proposal.effect).map(([key,n])=>
            <span key={key} className={n>0?"text-green-300":"text-red-300"}><ResourceIcon resource={key}/> {tr.resource(key)} {n>0?"+":""}{n}</span>)}</div>
  </>;
}

export default function EventManager() {
  const [pool,setPool]=useState<EventPool>("all");
  const tr = useTranslation();
  const pl = tr.language === "pl";
  const [data,setData] = useState<EventView>();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);
  const request = useRef(0);
  const load = useCallback(async () => {
    const id = ++request.current;
    try {
      const res = await fetch("/api/admin/events",{cache:"no-store"});
      if (!res.ok) throw Error();
      const next = await res.json();
      if (id === request.current) setData(next);
    } catch { setError(true); }
  },[]);
  useEffect(()=>{void load()},[load]);
  useCityUpdate(load);
  async function act(action: "roll"|"discard"|"resolve") {
    if (!data || busy) return;
    setBusy(true);
    setError(false);
    ++request.current;
    try {
      const res = await fetch("/api/admin/events",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action,pool,date:data.date,token:data.current?.token ?? null})});
      if (!res.ok) throw Error();
      const next=await res.json();
      setData(next);
    } catch { setError(true); await load(); }
    finally { setBusy(false); }
  }

  const current = data?.current;
  const proposal = current?.proposal;
  const options=data?.options.filter(o=>pool==="all" || eventPool(o.key)===pool)??[];
  const blocked=Object.keys(unavailable).filter(key=>(pool==="all" || eventPool(key)===pool) && !options.some(o=>o.key===key));
  const total=options.reduce((sum,o)=>sum+o.weight,0);
  const button = "inline-flex items-center gap-2 rounded-md border border-stone-700 px-4 py-2 text-sm hover:bg-stone-800 disabled:opacity-50";
  return <section className="mx-auto max-w-3xl space-y-5">
    {error && <p role="alert" className="text-sm text-red-300">{pl ? "Sprawdź połączenie i aktualny stan miasta. W razie zmiany warunków losuj ponownie." : "Check the connection and city state. Roll again if conditions changed."}</p>}
    {data && <>
      {<header className="flex flex-wrap items-center gap-5 text-sm text-stone-300">
        <h2 className="mr-auto text-lg font-bold text-amber-400">{formatHarptosDate(data.date)}</h2>
        <span className="flex items-center gap-2"><Heart size={16}/>Morale {data.morale}</span>
        <span className="flex items-center gap-2"><Shield size={16}/>{pl?"Bezpieczeństwo":"Safety"} {data.security}%</span>
      </header>}
      <div className="rounded-xl border border-amber-900/60 bg-gradient-to-br from-amber-950/30 to-stone-900 p-5">
        <p className="text-xs uppercase tracking-widest text-amber-400">{current?.approved ? (pl?"Wydarzenie zatwierdzone":"Approved event") : (pl?"Tylko dla DM":"DM only")}</p>
        {proposal ? <>
          <ProposalSummary proposal={proposal}/>
        </> : <h3 className="mt-3 text-xl">{pl?"Co dziś spotka Leilon?":"What awaits Leilon today?"}</h3>}
        {current?.approved===2 && <div className="mt-4 space-y-3">
          <p>{pl?"Czeka na raport poranny. Gracze jeszcze go nie widzą.":"Queued for the morning report. Still hidden from players."}</p>
          <button type="button" className={button} disabled={busy} onClick={()=>act("discard")}>{pl?"Usuń z raportu":"Remove from report"}</button>
        </div>}
        {!current?.approved && <>
          <p className="my-4 text-sm text-stone-400">{pl?"Po zatwierdzeniu skutki wydarzenia i wpis w kronice pojawią się od razu.":"Approval immediately applies the effects and publishes the event in the Chronicle."}</p>
          <div className="flex flex-wrap gap-2">
            {proposal && <button type="button" className={button+" bg-amber-800"} disabled={busy} onClick={()=>act("resolve")}><Check size={16}/>{pl?"Zastosuj teraz":"Apply now"}</button>}
            {<select className="rounded border border-stone-700 bg-stone-900 px-2" aria-label={pl?"Pula wydarzeń":"Event pool"} value={pool} onChange={e=>setPool(e.target.value as EventPool)}>
              <option value="all">{pl?"Wszystkie":"All"}</option>
              <option value="positive">{pl?"Pozytywne":"Positive"}</option>
              <option value="negative">{pl?"Negatywne":"Negative"}</option>
            </select>}
            {<button type="button" className={button} disabled={busy||!total} onClick={()=>act("roll")}><Dices size={16}/>{proposal?(pl?"Losuj ponownie":"Reroll"):(pl?"Losuj wydarzenie":"Roll event")}</button>}
            {proposal && <button type="button" className={button} disabled={busy} onClick={()=>act("discard")}>{pl?"Odrzuć":"Discard"}</button>}
          </div>
        </>}
      </div>
      {<div>
        <p className="mb-4 text-amber-200">{pl?"Szansa na spokojny dzień przy obecnym morale i bezpieczeństwie":"Quiet day chance at current morale and safety"} · {data.quiet}%</p>
        <h3 className="font-semibold">{pl?"Rodzaj wydarzenia przy ręcznym losowaniu":"Manual event roll odds"}</h3>
        <p className="my-2 text-sm text-stone-400">{pl?"Niskie morale sprzyja strajkom i bójkom. Dobra ochrona odstrasza złodziei i przyciąga kupców. Lista uwzględnia obsadę i zapasy.":"Low morale fuels strikes and fights. Safety deters thieves and attracts traders. Staffing and supplies determine eligibility."}</p>
        {!total && <p>{pl?"Brak dostępnych wydarzeń w tej puli.":"No eligible events in this pool."}</p>}
        {options.map(o=><div key={o.key} className="grid grid-cols-[1fr_25%_4rem] items-center gap-2 border-b border-stone-800 py-3 text-sm">
          <span>{o.title[tr.language]}<small className="block text-stone-400">{consequences[o.key]?.[tr.language]}</small></span><div className="h-1 rounded bg-stone-800"><div className="h-full rounded bg-amber-500" style={{width:100*o.weight/total+"%"}}/></div>
          <span className="text-right tabular-nums text-amber-200">{(100*o.weight/total).toLocaleString(pl?"pl":"en",{maximumFractionDigits:1})}%</span>
        </div>)}
        {blocked.length>0 && <h3 className="mt-5 font-semibold">{pl?"Niedostępne dzisiaj":"Unavailable today"}</h3>}
        {blocked.map(key=><div key={key} className="flex items-center justify-between gap-4 border-b border-stone-800 py-3 text-sm text-stone-400">
          <span>{unavailable[key][tr.language]}<small className="block">{consequences[key][tr.language]}</small></span><span>0%</span>
        </div>)}
      </div>}
    </>}
  </section>;
}
