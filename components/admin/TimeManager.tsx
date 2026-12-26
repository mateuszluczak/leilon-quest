"use client";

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
  parseHarptosDate,
} from "@/lib/harptos";

interface TimeManagerProps {
  city: City;
  buildings: BuildingWithNpcs[];
  hiddenBuildings?: string[];
  effectiveMorale: number;
  stormActive?: boolean;
  housing: CitySnapshot["housing"];
  onAction: (url: string, body: object) => Promise<void>;
}

export default function TimeManager({ city, buildings, hiddenBuildings = [], effectiveMorale, stormActive = false, housing, onAction }: TimeManagerProps) {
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
  const isValidAdvance = newDate > city.currentDate;

  const [override, setOverride] = useState({ date: city.currentDate, percent: 100 });
  const firstDayProduction = override.date === city.currentDate ? override.percent : 100;
  const [previewVersion, setPreviewVersion] = useState(0);
  useCityUpdate(() => setPreviewVersion((version) => version + 1));
  const [loadedPreview, setLoadedPreview] = useState<{ firstDayProduction: number; newDate: string; days: number; gold: number; materials: number; food: number; rates: DailyRates; foodShortage: number; debtDays: number; completed: { id: string; name: string; date: string; level: string }[]; rested: string[]; accidents: { date: string; name: string }[]; source: string; version: number } | null>(null);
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
    if (!preview) return;
    await onAction("/api/admin/time", { newDate, firstDayProduction });
  }

  const goldAfter = city.gold + (preview?.gold ?? 0);
  const materialsAfter = city.materials + (preview?.materials ?? 0);
  const foodAfter = city.food + (preview?.food ?? 0);

  return (
    <div className="space-y-5">
      {/* Top row: current date + current resources */}
      <div className="flex flex-wrap gap-3">
        <div className="rounded-xl border border-stone-700/50 bg-stone-900/50 p-4 flex-1 min-w-48">
          <p className="text-xs font-bold uppercase tracking-widest text-stone-500">{tr("Current In-Game Date")}</p>
          <p className="mt-1 text-2xl font-bold text-amber-400">{formatHarptosDate(city.currentDate)}</p>
        </div>
        <div className="rounded-xl border border-stone-700/50 bg-stone-900/50 p-4 flex-1 min-w-48">
          <p className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-2">{tr("Current Resources")}</p>
          <div className="flex gap-5 flex-wrap">
            <ResourceDisplay label={tr("Gold")} value={city.gold} color="text-amber-400" />
            <ResourceDisplay label={tr("Materials")} value={city.materials} color="text-sky-400" />
            <ResourceDisplay label={tr("Food")} value={city.food} color="text-orange-400" />
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-2 block text-xs font-bold uppercase tracking-widest text-stone-500">
            {tr("Advance to Date")}
          </label>

          <div className="flex flex-wrap gap-2">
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

        <button
          type="submit"
          disabled={!preview}
          className="w-full rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {tr("Advance Time")}
        </button>
      </form>

      {/* Active production summary */}
      <div>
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
      </div>
    </div>
  );
}

function ResourceDisplay({ label, value, color }: { label: string; value: number; color: string }) {
  const tr = useTranslation();
  return (
    <div className="flex flex-col">
      <span className={`text-xl font-bold tabular-nums ${color}`}>{formatAmount(value)}</span>
      <span className="text-[10px] text-stone-500 uppercase tracking-widest">{tr(label)}</span>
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
