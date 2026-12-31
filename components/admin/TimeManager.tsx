"use client";

import { forecast } from "@/lib/weather";
import type { EventView, Proposal } from "@/lib/city-events";
import { ProposalSummary } from "./EventManager";
import Editor from "./Editor";
import { useTranslation } from "@/lib/i18n";
import { useState, useMemo, useEffect } from "react";
import { useCityUpdate } from "@/lib/sseClient";
import type { CitySnapshot, DailyRates, BuildingWithNpcs } from "@/lib/types";
import type { City } from "@/lib/schema";
import { formatAmount } from "@/lib/resource-display";
import { calculateDailyRates, debtPenalty } from "@/lib/resources";
import {
  formatHarptosDate,
  harptosToDateStr,
  getPeriodsForYear,
  parseHarptosDate, addDays, festivalsFrom,
} from "@/lib/harptos";

interface TimeManagerProps {
  busy: boolean;
  city: City;
  buildings: BuildingWithNpcs[];
  hiddenBuildings?: string[];
  effectiveMorale: number;
  stormActive?: boolean;
  housing: CitySnapshot["housing"];
  onAction: (url: string, body: object) => Promise<void>;
}

export default function TimeManager({ busy, city, buildings, hiddenBuildings = [], effectiveMorale, stormActive = false, housing, onAction }: TimeManagerProps) {
  const tr = useTranslation();
  const activeBuildings = buildings.filter((b) => !hiddenBuildings.includes(b.id));
  const parsed = parseHarptosDate(city.currentDate);

  const [pickerYear, setPickerYear] = useState(parsed.year);
  const [pickerPeriod, setPickerPeriod] = useState(parsed.periodName);
  const [pickerDay, setPickerDay] = useState(parsed.day);

  const periods = useMemo(() => getPeriodsForYear(pickerYear), [pickerYear]);

  // If pickerPeriod no longer exists in the new year (e.g. Shieldmeet on non-leap), fall back
  const effectivePeriod =
    periods.find((p) => p.name === pickerPeriod)?.name ?? periods[0].name;
  const isFestival = periods.find((p) => p.name === effectivePeriod)?.kind === "festival";

  const newDate = harptosToDateStr(effectivePeriod, isFestival ? 1 : pickerDay, pickerYear);
  const pl = tr.language==="pl";
  const holidays = useMemo(()=>festivalsFrom(city.currentDate,newDate),[city.currentDate,newDate]);
  const season = forecast(newDate);
  const weatherLabel = season.snow ? tr("snow") : `${tr("clear")} ${100-season.rain}% · ${tr("rain")} ${season.rain}%`;
  const crossed = holidays.filter(h=>h.days>0 && h.date<=newDate);
  function chooseDate(date:string) {
    const target = parseHarptosDate(date);
    setPickerYear(target.year);
    setPickerPeriod(target.periodName);
    setPickerDay(target.day);
  }
  const [pending, setPending] = useState(false);
  const [auto,setAuto]=useState(true);
  const [resolvedDate,setResolvedDate]=useState("");
  const [eventError,setEventError]=useState(false);
  const isValidAdvance = newDate > city.currentDate;

  const [override, setOverride] = useState({ date: city.currentDate, percent: 100 });
  const firstDayProduction = override.date === city.currentDate ? override.percent : 100;
  const [previewVersion, setPreviewVersion] = useState(0);
  useCityUpdate(() => setPreviewVersion((version) => version + 1));
  const [offer,setOffer]=useState<{planId:string;proposal:Proposal;date:string}>();
  const [loadedPreview, setLoadedPreview] = useState<{ lost?:{materials:number;food:number}; planId?:string;events?:{gameDate:string;pl:string;en:string}[]; current?:EventView["current"]; revision: string; firstDayProduction: number; newDate: string; days: number; gold: number; materials: number; food: number; rates: DailyRates; foodShortage: number; debtDays: number; completed: { id: string; name: string; date: string; level: string }[]; rested: string[]; accidents: { date: string; name: string }[]; source: string; version: number } | null>(null);
  const [review,setReview] = useState<typeof loadedPreview>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const source = JSON.stringify([city, buildings]);
  useEffect(() => {
    if (!isValidAdvance) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/api/admin/time?newDate=${encodeURIComponent(newDate)}&firstDayProduction=${firstDayProduction}`, { signal: controller.signal })
        .then(async (response) => {
          const data = await response.json();
          if (!response.ok) throw new Error(data.error ?? "Could not calculate preview.");
          setLoadedPreview({ ...data, source, version: previewVersion });
          setPreviewError(null);
        })
        .catch((error) => { if (!controller.signal.aborted) setPreviewError(error.message); });
    }, 150);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [newDate, isValidAdvance, source, previewVersion, firstDayProduction]);
  const preview = isValidAdvance && loadedPreview?.newDate === newDate && loadedPreview.firstDayProduction === firstDayProduction && loadedPreview.source === source && loadedPreview.version === previewVersion ? loadedPreview : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || pending || !preview) return;
    if (auto && resolvedDate!==city.currentDate && !preview.current) await decide("chance");
    else if(auto && preview.days>1 && !preview.planId && preview.current?.approved!==0) await decide("period");
    else setReview(preview);
  }

  async function decide(action:"chance"|"approve"|"discard"|"period") {
    if (!preview || pending) return;
    setPending(true);
    setEventError(false);
    try {
      let next=preview;
      if (!offer && action!=="period") {
        const response=await fetch("/api/admin/events",{method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({date:city.currentDate,action,token:preview.current?.token ?? null})});
        if (!response.ok) throw Error();
        setResolvedDate(city.currentDate);
        const refreshed=await fetch(`/api/admin/time?newDate=${newDate}&firstDayProduction=${firstDayProduction}`,{cache:"no-store"});
        if (!refreshed.ok) throw Error();
        next={...await refreshed.json(),source,version:previewVersion};
      }
      if(auto && next.days>1 && next.current?.approved!==0) {
        const response=await fetch("/api/admin/time",{method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({reviewDays:true,newDate,firstDayProduction,planId:offer?.planId,decision:action})});
        if(!response.ok) throw Error();
        const data=await response.json();
        if(data.proposal) setOffer(data);
        else {
          setOffer(undefined);
          next={...data,source,version:previewVersion};
        }
      }
      setLoadedPreview(next);
      setReview(next);
    } catch {
      setReview(null);
      setOffer(undefined);
      setEventError(true);
      setPreviewVersion(v=>v+1);
    } finally { setPending(false); }
  }

  const goldAfter = city.gold + (preview?.gold ?? 0);
  const materialsAfter = city.materials + (preview?.materials ?? 0);
  const foodAfter = city.food + (preview?.food ?? 0);

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-2 block text-xs font-bold uppercase tracking-widest text-stone-500">
            {tr("Advance to Date")}
          </label>

          <div className="flex flex-wrap gap-2">
            {[1,3,7,10].map(days=>{
              const date = addDays(city.currentDate,days);
              return <button type="button" key={days} aria-pressed={date===newDate} onClick={()=>chooseDate(date)} className="rounded-lg border border-stone-700 px-4 py-2 text-sm hover:bg-stone-800 aria-pressed:border-amber-500 aria-pressed:text-amber-300">
                +{days} {tr.language==="pl" ? (days===1?"dzień":"dni") : (days===1?"day":"days")}
              </button>;
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {/* Year */}
            <div className="flex flex-col gap-0.5">
              <span className="text-[9px] font-bold uppercase tracking-widest text-stone-600">{tr("Year (DR)")}</span>
              <input
                type="number"
                value={pickerYear}
                min={1}
                onChange={(e) => setPickerYear(Number(e.target.value))}
                className="w-20 rounded border border-stone-700/60 bg-stone-800/60 px-2 py-1.5 text-sm text-stone-100 tabular-nums focus:outline-none focus:border-amber-600/60"
              />
            </div>

            {/* Month / Festival */}
            <div className="flex min-w-40 flex-1 flex-col gap-0.5">
              <span className="text-[9px] font-bold uppercase tracking-widest text-stone-600">{tr("Month / Festival")}</span>
              <select
                value={effectivePeriod}
                onChange={(e) => setPickerPeriod(e.target.value)}
                className="rounded border border-stone-700/60 bg-stone-800/60 px-2 py-1.5 text-sm text-stone-100 focus:outline-none focus:border-amber-600/60"
              >
                {periods.map((p) => (
                  <option key={p.name} value={p.name}>
                    {tr(p.name)}{p.kind === "festival" ? " ✦" : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Day (hidden for festival periods) */}
            {!isFestival && (
              <div className="flex flex-col gap-0.5">
                <span className="text-[9px] font-bold uppercase tracking-widest text-stone-600">{tr("Day")}</span>
                <input
                  type="number"
                  value={pickerDay}
                  min={1}
                  max={30}
                  onChange={(e) => setPickerDay(Math.max(1, Math.min(30, Number(e.target.value))))}
                  className="w-14 rounded border border-stone-700/60 bg-stone-800/60 px-2 py-1.5 text-sm text-stone-100 tabular-nums focus:outline-none focus:border-amber-600/60"
                />
              </div>
            )}
          </div>

          {/* Resolved Harptos date */}
          <p className="mt-1.5 text-xs text-stone-500">
            → {formatHarptosDate(newDate)}
            {!isValidAdvance && (
              <span className="ml-2 text-red-400">{tr("Must be after the current date")}</span>
            )}
          </p>
        </div>

        <fieldset className="space-y-3 rounded-xl border border-stone-700/60 bg-stone-900/50 p-4">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="day-production" className="text-sm font-semibold text-stone-200">
              {tr("Production on")} {formatHarptosDate(city.currentDate)}
            </label>
            <output htmlFor="day-production" className="text-lg font-bold tabular-nums text-amber-400">{firstDayProduction}%</output>
          </div>
          <input type="range" id="day-production" min={0} max={100} step={1} value={firstDayProduction}
            aria-valuetext={`${firstDayProduction}%`} className="block w-full accent-amber-500"
            onChange={(e) => setOverride({ date: city.currentDate, percent: Number(e.target.value) })} />
          <div className="flex gap-2">
            {[0, 25, 50, 75, 100].map((percent) => (
              <button type="button" key={percent} aria-pressed={firstDayProduction === percent}
                onClick={() => setOverride({ date: city.currentDate, percent })}
                className={`flex-1 rounded border py-2 text-xs font-semibold ${firstDayProduction === percent
                  ? "border-amber-600 bg-amber-900/40 text-amber-200" : "border-stone-700 text-stone-300 hover:bg-stone-800"}`}>
                {percent}%
              </button>
            ))}
          </div>
          <p className="text-xs leading-relaxed text-stone-400">
            {tr("Applies to production on top of morale. Later days use 100%. Building costs, wages, food consumption, training and construction follow the normal schedule.")}
          </p>
        </fieldset>

        {isValidAdvance && !preview && <p className="text-xs text-stone-400" role="status">{tr(previewError ?? "Calculating production, construction completions and experience…")}</p>}
        {/* Accrual preview */}
        {preview && (
          <div className="rounded-xl border border-amber-900/40 bg-amber-950/20 p-4 space-y-4">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-500/70">
              {tr("After")} {preview.days} {tr.noun(preview.days, "day")}
            </p>
            {preview.lost && <p className="text-sm text-red-300">{tr("Warehouse overflow")} · {tr("Materials")} −{formatAmount(preview.lost.materials)} · {tr("Food")} −{formatAmount(preview.lost.food)}</p>}
            {preview.foodShortage > 0 && <p className="text-sm text-red-300">{tr("Food shortfall on the last day ·")} {formatAmount(preview.foodShortage)} {tr("food · −20 morale next day")}</p>}
            {preview.debtDays > 0 && <p className="text-sm text-red-300">{tr("Days in debt ·")} {preview.debtDays} · −{formatAmount(debtPenalty(city.gold + preview.gold, preview.debtDays))} {tr("morale")}</p>}
            {preview.completed.map(project => (
              <p key={project.id} className="text-sm text-emerald-300">
                {formatHarptosDate(project.date)} · {tr(project.name)} {tr("construction will finish at")} {tr(project.level)}.
              </p>
            ))}
            {preview.rested.length > 0 && (
              <p className="text-sm text-emerald-300">{preview.rested.join(", ")} {tr("will recover from exhaustion after a day of rest.")}</p>
            )}
            {preview.accidents.map((accident, index) => (
              <p key={index} className="text-sm text-red-300">
                {formatHarptosDate(accident.date)} · {tr(accident.name)} {tr("will be injured at work and leave their post.")}
              </p>
            ))}
            {effectiveMorale !== 0 && (
              <p className={`text-xs italic ${effectiveMorale < 0 ? "text-red-400/80" : "text-green-400/80"}`}>
                {effectiveMorale < 0 ? "⚠" : "✦"} {tr("Starting morale")} {formatAmount(effectiveMorale, true)}{tr("% — production")} {effectiveMorale < 0 ? tr("reduced") : tr("boosted")}
                {housing.gravePenalty > 0 && tr.format(" (missing graves: −{0})", formatAmount(housing.gravePenalty))}
                {housing.penalty > 0 && tr.format(" (housing shortage: −{0})", formatAmount(housing.penalty))}
                {stormActive && tr(" (storm: −20)")}
              </p>
            )}

            {/* Resource flow table */}
            <div className="grid gap-2" style={{ gridTemplateColumns: "auto 1fr auto 1fr auto" }}>
              <ResourceRow
                label={tr("Gold")}
                current={city.gold}
                delta={preview.gold}
                after={goldAfter}
                currentColor="text-amber-400/60"
                deltaColor={preview.gold >= 0 ? "text-green-400" : "text-red-400"}
                afterColor={goldAfter >= 0 ? "text-amber-400" : "text-red-400"}
              />
              <ResourceRow
                label={tr("Materials")}
                current={city.materials}
                delta={preview.materials}
                after={materialsAfter}
                currentColor="text-sky-400/60"
                deltaColor={preview.materials >= 0 ? "text-green-400" : "text-red-400"}
                afterColor={materialsAfter >= 0 ? "text-sky-400" : "text-red-400"}
              />
              <ResourceRow
                label={tr("Food")}
                current={city.food}
                delta={preview.food}
                after={foodAfter}
                currentColor="text-orange-400/60"
                deltaColor={preview.food >= 0 ? "text-green-400" : "text-red-400"}
                afterColor={foodAfter >= 0 ? "text-orange-400" : "text-red-400"}
              />
            </div>

            {/* Per-day breakdown */}
            {(() => {
              const grossGold = preview.rates.gold + preview.rates.wages;
              const foodBalance = preview.rates.food + preview.rates.foodConsumption;
              return (
                <div className="border-t border-amber-900/30 pt-2 text-xs text-stone-500 space-y-0.5">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-stone-600 mb-1">{tr("First day ·")} {firstDayProduction}{tr("% production")}</div>
                  {(grossGold !== 0 || preview.rates.wages > 0) && (
                    <div className="flex gap-3">
                      {grossGold !== 0 && <span>{tr("Gold from buildings:")} <span className="text-amber-400/70">{formatAmount(grossGold, true)}{tr("g")}</span></span>}
                      {preview.rates.wages > 0 && <span>{tr("Wages:")} <span className="text-red-400/70">{formatAmount(-preview.rates.wages)}{tr("g")}</span></span>}
                    </div>
                  )}
                  {preview.rates.materials !== 0 && (
                    <div>{tr("Materials:")} <span className={preview.rates.materials >= 0 ? "text-sky-400/70" : "text-red-400/70"}>{formatAmount(preview.rates.materials, true)}{tr("m/day")}</span></div>
                  )}
                  {(foodBalance !== 0 || preview.rates.foodConsumption > 0) && (
                    <div className="flex gap-3">
                      {foodBalance !== 0 && <span>{tr("Food from buildings:")} <span className="text-orange-400/70">{formatAmount(foodBalance, true)}{tr("f")}</span></span>}
                      <span>{tr("Consumed:")} <span className="text-red-400/70">{formatAmount(-preview.rates.foodConsumption)}{tr("f")}</span></span>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {eventError && <p role="alert" className="text-red-300">{pl?"Sprawdź wydarzenie i aktualny stan miasta.":"Check the event and current city state."}</p>}
        {preview?.current ? <p className="text-amber-300">{preview.current.approved ? (pl?"W raporcie":"In report") : (pl?"Do decyzji":"Pending")} · {preview.current.proposal.title[tr.language]}</p>
          : resolvedDate===city.currentDate && <p>{pl?"Pierwszy dzień bez wydarzenia":"First day is quiet"}</p>}
        {(!preview?.current && resolvedDate!==city.currentDate || (preview?.days??0)>1) &&
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={auto} disabled={pending} onChange={e=>{
            setAuto(e.target.checked);
            setOffer(undefined);
            setPreviewVersion(v=>v+1);
          }}/>
            {pl?"Losuj wydarzenia na każdy dzień bez ustalonego wyniku. Dzień może być spokojny.":"Roll for each undecided day. Some days may be quiet."}
          </label>}
        <button
          type="submit"
          disabled={busy || pending || !preview}
          className="w-full rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {tr.language==="pl"?"Sprawdź i potwierdź":"Review changes"}
        </button>
      </form>

      {review && <Editor title={tr("Advance Time")} close={()=>{if(!pending){setReview(null);setOffer(undefined)}}}>
        {review===preview && (offer || preview.current?.approved===0) ? <div className="space-y-4">
          <p className="text-amber-300">{formatHarptosDate(offer?.date??city.currentDate)}</p>
          <ProposalSummary proposal={offer?.proposal??preview.current!.proposal}/>
          <div className="flex gap-4">
            <button disabled={pending} className="rounded bg-amber-700 px-4 py-2" onClick={()=>decide("approve")}>{pl?"Przyjmij do raportu":"Add to report"}</button>
            <button disabled={pending} onClick={()=>decide("discard")}>{pl?"Odrzuć":"Discard"}</button>
          </div>
        </div> : review!==preview ? <p role="alert">{tr.language==="pl"?"Stan miasta się zmienił. Sprawdź ponownie podgląd.":"City changed. Review the new preview."}</p> :
          <div className="space-y-4">
            <p className="text-lg">{formatHarptosDate(city.currentDate)} → <strong className="text-amber-300">{formatHarptosDate(newDate)}</strong></p>
            {preview.days>1 && preview.events?.length ? <div className="space-y-2">{preview.events.map(event=>
              <p key={event.gameDate}><strong>{formatHarptosDate(event.gameDate)}</strong> · {event[tr.language]}</p>)}</div>
            : preview.current?.approved ? <ProposalSummary proposal={preview.current.proposal}/> : <p>{pl?"Brak nowego wydarzenia":"No new event"}</p>}
            <p>{preview.days} {tr.noun(preview.days,"day")} · {tr.language==="pl"?"Produkcja pierwszego dnia":"First-day production"} {firstDayProduction}%</p>
            <div className="divide-y divide-stone-700">
              {(["gold","materials","food"] as const).map((key,i)=><div key={key} className="flex justify-between gap-2 py-2 tabular-nums">
                <span>{tr(["Gold","Materials","Food"][i])}</span>
                <span>{formatAmount(city[key])} → <strong>{formatAmount(city[key]+preview[key])}</strong> ({formatAmount(preview[key],true)})</span>
              </div>)}
            </div>
            {crossed.length>0 && <p className="text-amber-300">{pl?"Święta w tym okresie":"Festivals in this period"} · {crossed.map(h=>formatHarptosDate(h.date)).join(" · ")}</p>}
            {preview.completed.map(b=><p key={b.id}>{tr(b.name)} → {tr(b.level)}</p>)}
            {preview.accidents.map((a,i)=><p key={i} className="text-red-300">{tr(a.name)} {tr("will be injured at work and leave their post.")}</p>)}
            {preview.foodShortage>0 && <p className="text-red-300">{tr("Food shortfall on the last day ·")} {formatAmount(preview.foodShortage)}</p>}
            {preview.debtDays>0 && <p className="text-red-300">{tr("Days in debt ·")} {preview.debtDays}</p>}
            <p>{tr("Map weather")} · {weatherLabel}</p>
            <div className="flex flex-wrap justify-end gap-3">
              <button onClick={()=>setReview(null)} className="px-3">{tr("Cancel")}</button>
              <button disabled={busy} className="rounded bg-amber-700 px-4 py-2 font-semibold" onClick={()=>{
                setReview(null);
                void onAction("/api/admin/time",{newDate,firstDayProduction,revision:preview.revision,planId:preview.planId});
              }}>{tr("Advance Time")} · +{preview.days}</button>
            </div>
          </div>}
      </Editor>}

      <details><summary className="cursor-pointer text-stone-300">{tr("Buildings")}</summary>
        <p className="mb-2 text-xs font-bold uppercase tracking-widest text-stone-500">{tr("First day by building ·")} {firstDayProduction}{tr("% production")}</p>
        <div className="space-y-1">
          {activeBuildings
            .filter((b) => b.level !== "ruined" && !b.upgradeEndDate)
            .map((b) => {
              const buildingRates = calculateDailyRates([b], 0, 0, 0, effectiveMorale, firstDayProduction, 0, city.materials);
              const netGold = buildingRates.gold;
              const mats = buildingRates.materials;
              const food = buildingRates.food;
              if (netGold === 0 && mats === 0 && food === 0) return null;
              return (
                <div key={b.id} className="flex justify-between text-xs text-stone-400">
                  <span>{tr(b.name)}{b.workers > 0 ? tr.format(" ({0}w)", b.workers) : ""}</span>
                  <span>
                    {netGold !== 0 && <span className={netGold > 0 ? "text-amber-400/70" : "text-red-400/70"}>{formatAmount(netGold, true)}{tr("g")} </span>}
                    {mats !== 0 && <span className={mats > 0 ? "text-sky-400/70" : "text-red-400/70"}>{formatAmount(mats, true)}{tr("m")} </span>}
                    {food !== 0 && <span className={food > 0 ? "text-orange-400/70" : "text-red-400/70"}>{formatAmount(food, true)}{tr("f")} </span>}
                    <span className="text-stone-600">{tr("/ day")}</span>
                  </span>
                </div>
              );
            })}
        </div>
      </details>
    </div>
  );
}

function ResourceRow({
  label, current, delta, after,
  currentColor, deltaColor, afterColor,
}: {
  label: string; current: number; delta: number; after: number;
  currentColor: string; deltaColor: string; afterColor: string;
}) {
  const tr = useTranslation();
  return (
    <>
      <span className="text-xs text-stone-500 self-center pr-1">{tr(label)}</span>
      <span className={`text-sm font-semibold tabular-nums text-right self-center ${currentColor}`}>{formatAmount(current)}</span>
      <span className={`text-sm font-bold tabular-nums text-center self-center px-2 ${deltaColor}`}>{formatAmount(delta, true)}</span>
      <span className="text-stone-600 self-center">→</span>
      <span className={`text-sm font-bold tabular-nums self-center ${afterColor}`}>{formatAmount(after)}</span>
    </>
  );
}
