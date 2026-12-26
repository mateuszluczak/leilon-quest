"use client";

import { useTranslation } from "@/lib/i18n";
import { useState } from "react";
import { Dices, X } from "lucide-react";
import { ancestry, compatibleTraits, DISCOVERY_DAYS, MAX_TRAITS, RACIAL, RACES, TRAIT_IDS, TRAITS, type TraitId } from "@/lib/traits";
import type { Citizen } from "@/lib/schema";

type Subject = Pick<Citizen, "id" | "traits" | "race" | "racialOverride">;
const selectStyle = "max-w-full rounded border border-stone-700 bg-stone-900 px-2 py-1 text-stone-100";

export default function CitizenTraitsEditor({ citizen, onSaved, onClose }: {
  citizen: Subject; onSaved: () => Promise<void>; onClose: () => void;
}) {
  const tr = useTranslation();
  const [original] = useState(citizen);
  const [override, setOverride] = useState(original.racialOverride);
  const [selected, setSelected] = useState(original.traits);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const racial = RACIAL[ancestry({ race: citizen.race, racialOverride: override })];

  function choices(slot: number) {
    const others = selected.filter((_, i) => i !== slot).map(t => t.id);
    return TRAIT_IDS.filter(id => compatibleTraits([...others, id]));
  }
  function change(slot: number, id: TraitId) {
    const next = [...selected];
    next[slot] = original.traits.find(t => t.id === id) ?? { id, days: 0, revealed: false };
    setSelected(next);
  }
  function roll(slot: number) {
    const pool = choices(slot).filter(id => id !== selected[slot]?.id);
    change(slot, pool[Math.floor(Math.random() * pool.length)]);
  }
  async function save() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/citizens/${citizen.id}/traits`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expected: original.traits, expectedOverride: original.racialOverride, racialOverride: override,
          traits: selected.map(({ id, revealed }) => ({ id, revealed })),
        }),
      });
      if (!response.ok) throw new Error((await response.json()).error);
      await onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save traits.");
    } finally { setBusy(false); }
  }
  return <fieldset disabled={busy} className="mt-3 space-y-3 rounded-lg border border-stone-700 bg-stone-950/50 p-4 text-sm">
    <label className="flex flex-wrap items-center gap-2">{tr("Racial trait")}
      <select className={selectStyle} value={override ?? ""} onChange={e => setOverride((e.target.value || null) as Citizen["racialOverride"])}>
        <option value="">{tr("Default ·")} {tr.race(citizen.race)}</option>
        {RACES.map(r => <option key={r} value={r}>{tr(RACIAL[r].name)} · {tr(r)}</option>)}
      </select>
    </label>
    <p className="text-xs text-stone-400">{tr(racial.name)} · {tr(racial.effect)} {tr("Food portions still follow the citizen’s race.")}</p>
    <p className="text-xs text-amber-300">{tr("Hidden traits apply immediately. Players discover them after 3, 7 and 14 working days. Re-hiding a revealed trait restarts its discovery.")}</p>
    {DISCOVERY_DAYS.map((days, slot) => {
      if (slot > selected.length) return null;
      const item = selected[slot];
      return <div key={slot} className="space-y-2 border-t border-stone-800 pt-3">
        <div className="flex flex-wrap items-center gap-3">
          <label>{tr("Trait")} {slot + 1} <select className={selectStyle} value={item?.id ?? ""} onChange={e => change(slot, e.target.value as TraitId)}>
            <option value="" disabled>{tr("Choose a trait…")}</option>
            {choices(slot).map(id => <option key={id} value={id}>{tr(TRAITS[id].name)}</option>)}
          </select></label>
          <button type="button" className="flex items-center gap-1 text-amber-400" onClick={() => roll(slot)}><Dices size={16}/> {tr("Roll")}</button>
          {item && <>
            <label className="flex items-center gap-2"><input type="checkbox" checked={item.revealed} onChange={e => setSelected(selected.map((t, i) => i === slot ? { ...t, revealed: e.target.checked, days: 0 } : t))} /> {tr("Revealed")}</label>
            {!item.revealed && <span className="text-xs text-stone-400">{item.days >= days ? tr("Reveals on save") : tr.format("{0} / {1} work days", item.days, days)}</span>}
            <button type="button" className="ml-auto text-red-400" aria-label={tr.format("Remove trait {0}", slot+1)} onClick={() => setSelected(selected.filter((_, i) => slot !== i))}><X size={16}/></button>
          </>}
        </div>
        {item && <p className="text-xs text-stone-300">{tr(TRAITS[item.id].effect)}</p>}
      </div>;
    })}
    {error && <p role="alert" className="text-red-400">{tr(error)}</p>}
    <div className="flex items-center gap-4">
      <button type="button" className="text-emerald-400" onClick={save}>{busy ? tr("Saving…") : tr("Save traits")}</button>
      <button type="button" onClick={onClose}>{tr("Cancel")}</button>
      <span className="text-xs text-stone-400">{selected.length} / {MAX_TRAITS} {tr("personal traits")}</span>
    </div>
  </fieldset>;
}
