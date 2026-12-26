"use client";

import { useTranslation } from "@/lib/i18n";
import { useState } from "react";
import { TRADES, TRADE_LEVELS, tradeLevel, experienceOf, type Experience } from "@/lib/trades";

export default function CitizenExperienceEditor({ citizen, onSaved, onCancel, parchment = false }: {
  citizen: Experience & { id: number };
  onSaved: () => void | Promise<void>;
  onCancel: () => void;
  parchment?: boolean;
}) {
  const tr = useTranslation();
  const [values, setValues] = useState(() => experienceOf(citizen));
  const [expected, setExpected] = useState(() => experienceOf(citizen));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/citizens/${citizen.id}/experience`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ experience: values, expectedExperience: expected }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not save experience.");
      setExpected({ ...values });
      await onSaved();
      setMessage("Experience saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save experience.");
    } finally { setSaving(false); }
  }
  return (
    <form onSubmit={save} className={`citizen-experience-editor ${parchment ? "is-parchment" : "is-admin"}`}>
      <h3>{tr("DM · Edit experience")}</h3>
      <p>{tr("Set each trade independently. Skills decay after 7 idle days by default. Race and traits can change this interval. Editing a trade resets its inactivity and fractional progress.")}</p>
      <div className="citizen-experience-fields">
        {TRADES.map((trade) => (
          <div key={trade.id}>
            <label htmlFor={`xp-${citizen.id}-${trade.id}`}>{tr(trade.name)} {tr("· days")}</label>
            <input id={`xp-${citizen.id}-${trade.id}`} type="number" min={0} max={1000000} step={1} required disabled={saving} value={values[trade.field]}
              onChange={(event) => setValues((prev) => ({ ...prev, [trade.field]: Number(event.target.value) }))} />
            <label htmlFor={`xp-level-${citizen.id}-${trade.id}`} className="sr-only">{tr(trade.name)} {tr("level")}</label>
            <select id={`xp-level-${citizen.id}-${trade.id}`} disabled={saving} value={tradeLevel(values[trade.field]).days}
              onChange={(event) => setValues((prev) => ({ ...prev, [trade.field]: Number(event.target.value) }))}>
              {TRADE_LEVELS.map((level) => <option key={level.days} value={level.days}>{tr(level.name)} · {Math.round(level.efficiency * 100)}%</option>)}
            </select>
          </div>
        ))}
      </div>
      <div className="citizen-experience-buttons">
        <button type="submit" disabled={saving}>{saving ? tr("Saving…") : tr("Save experience")}</button>
        <button type="button" disabled={saving} onClick={onCancel}>{tr("Close editor")}</button>
        <button type="button" disabled={saving} onClick={() => { setValues(experienceOf(citizen)); setExpected(experienceOf(citizen)); setMessage(null); }}>{tr("Reload current values")}</button>
      </div>
      {message && <p role="status">{tr(message)}</p>}
    </form>
  );
}
