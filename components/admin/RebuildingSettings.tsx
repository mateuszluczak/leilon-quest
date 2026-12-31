"use client";
import { useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { defaults, goals, keys, validGoals, type Goals } from "@/lib/rebuilding";

export default function RebuildingSettings({initial, busy, save}: {
  initial: Goals; busy: boolean; save: (value: Goals) => Promise<void>;
}) {
  const pl = useTranslation().language === "pl";
  const [values,setValues] = useState(initial);
  const dirty = keys.some(k => values[k].enabled !== initial[k].enabled || values[k].target !== initial[k].target);
  const columns = "grid grid-cols-[1fr_25%_16%] items-center gap-2";
  return <details className="max-w-2xl rounded-lg border border-stone-700 bg-stone-900 p-4">
    <summary className="cursor-pointer font-semibold text-amber-200">{pl ? "Odbudowa Leilon" : "Rebuilding Leilon"}</summary>
    <form onSubmit={e => {
      e.preventDefault();
      if (!busy && dirty && validGoals(values)) void save(values);
    }}>
      <fieldset disabled={busy} className="min-w-0 space-y-2 text-sm">
        <div className={columns + " mt-3 text-xs text-stone-400"}>
          <span>{pl ? "Wskaźnik" : "Metric"}</span><span>{pl ? "Cel" : "Target"}</span><span>{pl ? "Aktywny" : "Active"}</span>
        </div>
        {keys.map(k => {
          const label = goals[k][pl ? "pl" : "en"];
          return <div key={k} className={columns}>
            <span className="break-words">{label}</span>
            <input className="min-w-0 rounded border border-stone-600 bg-stone-800 p-2"
              aria-label={label} type="number" step={1} required readOnly={k==="ruins"}
              min={k==="ruins"?0:1} max={goals[k].max}
              value={Number.isNaN(values[k].target) ? "" : values[k].target}
              onChange={e => setValues({...values,[k]:{...values[k],target:e.target.valueAsNumber}})}/>
            <input type="checkbox" className="justify-self-start" checked={values[k].enabled}
              aria-label={(pl?"Aktywny cel – ":"Active goal – ")+label}
              onChange={e => setValues({...values,[k]:{...values[k],enabled:e.target.checked}})}/>
          </div>;
        })}
        {!keys.some(k=>values[k].enabled) && <p role="status" className="text-xs text-stone-300">
          {pl ? "Włącz przynajmniej jeden cel." : "Enable at least one goal."}
        </p>}
        <div data-controls>
          <button type="submit" disabled={!dirty || !validGoals(values)}>{pl ? "Zapisz cele" : "Save goals"}</button>
          <button type="button" disabled={!dirty} onClick={() => setValues(initial)}>{pl ? "Cofnij" : "Undo"}</button>
          <button type="button" onClick={() => setValues(defaults)}>{pl ? "Domyślne" : "Defaults"}</button>
        </div>
      </fieldset>
    </form>
  </details>;
}
