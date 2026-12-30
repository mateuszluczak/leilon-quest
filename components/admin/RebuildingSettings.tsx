"use client";
import { useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { defaults, goals, keys, validGoals, type Goals } from "@/lib/rebuilding";

export default function RebuildingSettings({initial, busy, save}: {
  initial: Goals; busy: boolean; save: (value: Goals) => Promise<void>;
}) {
  const pl = useTranslation().language === "pl";
  const [values,setValues] = useState(initial);
  const sum = keys.reduce((n,k) => n + (values[k].weight || 0), 0);
  const dirty = keys.some(k => values[k].weight !== initial[k].weight || values[k].target !== initial[k].target);
  const columns = "grid grid-cols-[1fr_25%_21%] items-center gap-2";
  return <details className="max-w-2xl rounded-lg border border-stone-700 bg-stone-900 p-4">
    <summary className="cursor-pointer font-semibold text-amber-200">{pl ? "Odbudowa Leilon" : "Rebuilding Leilon"}</summary>
    <form onSubmit={e => {
      e.preventDefault();
      if (!busy && dirty && validGoals(values)) void save(values);
    }}>
      <fieldset disabled={busy} className="min-w-0 space-y-2 text-sm">
        <p className="my-3 text-stone-300">{pl ? "Waga 0 wyłącza cel. Pozostałe wagi są przeliczane proporcjonalnie." : "A weight of 0 hides the goal. Other weights count proportionally."}</p>
        <div className={columns + " text-xs text-stone-400"}>
          <span>{pl ? "Wskaźnik" : "Metric"}</span><span>{pl ? "Cel" : "Target"}</span><span>{pl ? "Waga" : "Weight"}</span>
        </div>
        {keys.map(k => {
          const label = goals[k][pl ? "pl" : "en"];
          return <div key={k} className={columns}>
            <span className="break-words">{label}{["safety","housing"].includes(k) ? " (%)" : ""}</span>
            {(["target","weight"] as const).map(f => <input key={f}
              className="min-w-0 rounded border border-stone-600 bg-stone-800 p-2"
              aria-label={label + " " + (pl ? f === "target" ? "cel" : "waga" : f)}
              type="number" step={1} required min={f === "target" ? 1 : 0} max={f === "target" ? goals[k].max : 100}
              value={Number.isNaN(values[k][f]) ? "" : values[k][f]}
              onChange={e => setValues({...values,[k]:{...values[k],[f]:e.target.valueAsNumber}})}/>)}
          </div>;
        })}
        <p role="status" className="text-xs text-stone-300">
          {!sum ? (pl ? "Włącz przynajmniej jeden cel." : "Enable at least one goal.")
            : (pl ? "Suma wag " : "Total weight ") + sum}
        </p>
        <div data-controls>
          <button type="submit" disabled={!dirty || !validGoals(values)}>{pl ? "Zapisz cele" : "Save goals"}</button>
          <button type="button" disabled={!dirty} onClick={() => setValues(initial)}>{pl ? "Cofnij" : "Undo"}</button>
          <button type="button" onClick={() => setValues(defaults)}>{pl ? "Domyślne" : "Defaults"}</button>
        </div>
      </fieldset>
    </form>
  </details>;
}
