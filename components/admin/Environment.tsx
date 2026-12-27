"use client";

import { useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { forecast, seasons, WEATHER } from "@/lib/weather";
import type { City } from "@/lib/schema";

export default function Environment({city,busy,save}:{
  city:City;
  busy:boolean;
  save:(body:object)=>void;
}) {
  const tr = useTranslation();
  const pl = tr.language === "pl";
  const lang = pl ? "pl" : "en";
  const [draft,setDraft] = useState<string>();
  const calendar = forecast(city.currentDate);
  const button = "rounded-md border border-stone-700 px-3 py-2 text-sm text-stone-300 hover:bg-stone-800 aria-pressed:border-amber-600 aria-pressed:bg-amber-950 aria-pressed:text-amber-200";
  function options(label:string, choices:string[], current:number, select:(index:number)=>void) {
    return <section className="space-y-2">
      <h2 className="text-sm font-semibold text-stone-200">{label}</h2>
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {choices.map((name,i)=><button type="button" className={button} key={name}
          aria-pressed={i===current} onClick={()=>select(i)}>{name}</button>)}
      </div>
    </section>;
  }
  const toggle = pl ? ["Wyłączone","Włączone"] : ["Off","On"];
  return <fieldset disabled={busy} className="max-w-3xl space-y-5 disabled:opacity-70">
    <div className="space-y-5 rounded-xl border border-stone-700/60 bg-stone-900/50 p-5">
      {options(pl?"Pora dnia":"Time of day",pl?["Dzień","Noc"]:["Day","Night"],city.nightMode,
        i=>save({nightMode:!!i}))}
      {options(pl?"Pora roku":"Season",[(pl?"Kalendarz · ":"Calendar · ")+calendar[lang],...seasons.map(s=>s[lang])],
        seasons.findIndex(s=>s.start===city.seasonOverride)+1,i=>save({seasonOverride:seasons[i-1]?.start??null}))}
      {options(tr("Map weather"),WEATHER.map(w=>tr(w)),WEATHER.indexOf(city.weather),i=>save({weather:WEATHER[i]}))}
      <p className="text-xs text-stone-400">{pl
        ?"Po przesunięciu czasu nastanie dzień, pora roku wróci do kalendarza, a pogoda zostanie wylosowana na nowo."
        :"Advancing time restores daylight and the calendar season, then rolls new weather."}</p>
      {options(pl?"Mieszkańcy na mapie":"Citizens on the map",pl ? ["W ukryciu","Na ulicach"] : ["Sheltering","Out and about"],city.showWalkers,i=>save({showWalkers:!!i}))}
    </div>
    <div className="space-y-3 rounded-xl border border-stone-700/60 bg-stone-900/50 p-5">
      {options(pl?"Dodatkowa burza · wydarzenie":"Storm event",toggle,city.stormActive,i=>save({stormActive:!!i}))}
      <p className="text-xs text-stone-400">{pl?"Niezależna od pogody. Dodaje chmurę na mapie i obniża morale o 20.":"Independent of weather. Adds a storm cloud and reduces morale by 20."}</p>
      <label className="block text-sm">{tr("Player message (shown when they click the storm icon)")}
        <textarea rows={3} className="mt-2 block w-full rounded border border-stone-700 bg-stone-950 p-3"
          value={draft??city.stormMessage} onChange={event=>setDraft(event.target.value)} />
      </label>
      <button type="button" className={button+" disabled:opacity-40"} disabled={draft===undefined || draft===city.stormMessage}
        onClick={()=>save({stormMessage:draft})}>{tr("Save Message")}</button>
    </div>
  </fieldset>;
}
