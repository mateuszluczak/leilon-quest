"use client";


import { GoldIcon, MaterialsIcon, FoodIcon } from "@/components/hud/CityIcons";
import { useState } from "react";
import { useTranslation } from "@/lib/i18n";
import type { City } from "@/lib/schema";
import { FULL_HOUSING_PENALTY_PERCENT } from "@/lib/game-data";
import { clampMorale } from "@/lib/resources";
import styles from "./ResourceManager.module.css";

interface ResourceManagerProps {
  city: City;
  moraleModifier: number;
  busy: boolean;
  onAction: (url: string, body: object, onSuccess: () => void) => Promise<void>;
}

const resources = [
  { key: "gold", name: "Gold", Icon: GoldIcon, color: "text-amber-300" },
  { key: "materials", name: "Materials", Icon: MaterialsIcon, color: "text-sky-300" },
  { key: "food", name: "Food", Icon: FoodIcon, color: "text-orange-300" },
] as const;
const empty = { gold: "", materials: "", food: "" };
const signed = (n: number) => n > 0 ? "+" + n : String(n);

function Stepper({ label, value, change, morale = false }: {
  label: string;
  value: string;
  change: (value: string) => void;
  morale?: boolean;
}) {
  const steps = morale ? [-25, -10, -5, 5, 10, 25] : [-10, -1, 1, 10];
  function step(n: number) {
    const next = (Number(value) || 0) + n;
    change(String(morale ? clampMorale(next) : next));
  }
  const button = (n: number) => (
    <button type="button" key={n} aria-label={label + " " + signed(n)} onClick={() => step(n)}>
      {signed(n)}
    </button>
  );

  return (
    <div className={styles.stepper}>
      {steps.filter(n => n < 0).map(button)}
      <input type="text" inputMode="numeric" aria-label={label} value={value} placeholder="0"
        onChange={e => {
          const text = e.target.value;
          if (/^[+-]?[0-9]*$/.test(text) && (text.length <= 1 || Number.isSafeInteger(Number(text)))) change(text);
        }}
      />
      {steps.filter(n => n > 0).map(button)}
    </div>
  );
}

function SubmitChanges({ reason, setReason, placeholder, action, reset, dirty, valid }: {
  reason: string;
  setReason: (value: string) => void;
  placeholder: string;
  action: string;
  reset: () => void;
  dirty: boolean;
  valid: boolean;
}) {
  const tr = useTranslation();
  return (
    <footer>
      <label>
        {tr("Reason")} <span className="text-amber-300">*</span>
        <textarea value={reason} onChange={e => setReason(e.target.value)}
          placeholder={placeholder} rows={2} required />
      </label>
      <div className="flex gap-2">
        <button type="button" disabled={!dirty && !reason} onClick={reset}>{tr("Clear")}</button>
        <button type="submit" disabled={!valid || !reason.trim()}>{action}</button>
      </div>
    </footer>
  );
}

export default function ResourceManager({ city, moraleModifier, onAction, busy }: ResourceManagerProps) {
  const tr = useTranslation();
  const pl = tr.language === "pl";
  const fmt = new Intl.NumberFormat(pl ? "pl-PL" : "en-US", { maximumFractionDigits: 1 });
  const [values, setValues] = useState(empty);
  const [reason, setReason] = useState("");
  const [target, setTarget] = useState<string | null>(null);
  const [moraleReason, setMoraleReason] = useState("");
  const base = target ?? String(city.morale);
  const proposed = Number(base);
  const validMorale = base !== "" && Number.isInteger(proposed) && Math.abs(proposed) <= 100;
  const effective = (n: number) => signed(clampMorale(n + moraleModifier)) + "%";
  const preview = resources.map(resource => {
    const current = city[resource.key];
    const delta = Number(values[resource.key]);
    // Match /api/admin/resources. Deductions cannot increase an existing debt.
    const applied = Math.max(delta, -Math.max(0, current));
    return { ...resource, current, delta, applied, after: current + applied };
  });
  const canAdjust = preview.every(row => Number.isSafeInteger(row.delta)) && preview.some(row => row.applied !== 0);

  function resetResources() {
    setValues(empty);
    setReason("");
  }
  function resetMorale() {
    setTarget(null);
    setMoraleReason("");
  }

  return (
    <div className={styles.grid}>
      <form onSubmit={e => {
        e.preventDefault();
        if (busy || !canAdjust || !reason.trim()) return;
        const changes = Object.fromEntries(preview.map(row => [row.key, row.delta]));
        void onAction("/api/admin/resources", { ...changes, reason: reason.trim() }, resetResources);
      }}>
        <fieldset disabled={busy}>
          <h2>{pl ? "Korekta zasobów" : "Adjust resources"}</h2>
          {preview.map(({ key, name, Icon, color, current, delta, applied, after }) => (
            <section key={key}>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2"><Icon size={16} className={color}/>{tr(name)}</span>
                <output aria-live="polite">
                  {fmt.format(current)}
                  {Number.isFinite(delta) && delta !== 0 && (
                    <strong className={applied > 0 ? "text-emerald-300" : "text-orange-300"}> → {fmt.format(after)}</strong>
                  )}
                </output>
              </div>
              <Stepper label={tr(name)} value={values[key]} change={value => setValues({...values, [key]: value})}/>
              {Number.isFinite(delta) && applied !== delta && (
                <p className="text-xs text-amber-300">
                  {pl ? "Można odjąć maksymalnie " : "Maximum deduction is "}{fmt.format(Math.abs(applied))}.
                </p>
              )}
            </section>
          ))}
          <SubmitChanges reason={reason} setReason={setReason} reset={resetResources}
            placeholder={tr("e.g. Players found a merchant's cache...")} action={tr("Apply Adjustment")}
            valid={canAdjust} dirty={Object.values(values).some(Boolean)} />
        </fieldset>
      </form>

      <form onSubmit={e => {
        e.preventDefault();
        if (busy || !validMorale || proposed === city.morale || !moraleReason.trim()) return;
        void onAction("/api/admin/resources", { moraleTo: proposed, reason: moraleReason.trim() }, resetMorale);
      }}>
        <fieldset disabled={busy}>
          <h2>{tr("Morale")}</h2>
          <dl>
            <div><dt>{tr("Base")}</dt><dd>{signed(city.morale)}</dd></div>
            <div><dt>{tr("Modifiers")}</dt><dd>{signed(moraleModifier)}</dd></div>
            <div><dt>{tr("Effective")}</dt><dd>{effective(city.morale)}</dd></div>
          </dl>
          <section>
            <div className="flex items-center justify-between gap-2">
              <span>{pl ? "Nowa baza" : "New base"}</span>
              <output className="text-amber-200">{validMorale ? signed(proposed) : "—"}</output>
            </div>
            <div className="flex items-center gap-3 text-xs text-stone-400">
              −100
              <input aria-label={tr("Morale")} type="range" min={-100} max={100} step={1}
                value={validMorale ? proposed : city.morale} onChange={e => setTarget(e.target.value)}
                className="min-w-0 flex-1 accent-amber-500" />
              +100
            </div>
            <Stepper label={pl ? "Nowa baza" : "New base"} value={base} change={setTarget} morale />
            <p className="text-sm text-stone-300" aria-live="polite">
              {validMorale ? <>
                {pl ? "Morale po zmianie" : "Effective morale after change"}{" "}
                <strong className="text-amber-200">{effective(proposed)}</strong>
              </> : <span className="text-orange-300">{pl ? "Wpisz wartość od −100 do 100." : "Enter a value between −100 and 100."}</span>}
            </p>
          </section>
          <details>
            <summary>{pl ? "Co wpływa na morale?" : "What affects morale?"}</summary>
            {tr("Base morale set by DM. Each missing grave costs 5 morale (up to 40). The housing penalty reaches its cap when")} {FULL_HOUSING_PENALTY_PERCENT}{tr("% of residents in town lack homes. Missed meals cost 20 the next day. Debt costs 10 plus 5 per additional day (up to 40).")}
          </details>
          <SubmitChanges reason={moraleReason} setReason={setMoraleReason} reset={resetMorale}
            placeholder={tr("e.g. Citizens morale improved after defeating the goblin threat...")} action={tr("Set Morale")}
            valid={validMorale && proposed !== city.morale} dirty={target !== null} />
        </fieldset>
      </form>
    </div>
  );
}
