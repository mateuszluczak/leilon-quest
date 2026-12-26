"use client";

import { useTranslation } from "@/lib/i18n";
import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import type { FamilyState } from "@/lib/types";

type Candidate = { id: number; name: string; age: number; race: string; deceased: boolean; draft: boolean; spouseId: number | null };
type FamilyData = { family: FamilyState; revision: string; candidates: Candidate[]; inferredSiblings: { id: number; name: string }[] };

export default function CitizenRelationshipsEditor({ citizenId, onSaved, onCancel, parchment = false }: {
  citizenId: number;
  onSaved: () => void | Promise<void>;
  onCancel: () => void;
  parchment?: boolean;
}) {
  const tr = useTranslation();
  const [data, setData] = useState<FamilyData | null>(null);
  const [family, setFamily] = useState<FamilyState | null>(null);
  const [targets, setTargets] = useState({ parentIds: "", childIds: "", siblingIds: "" });
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/citizens/${citizenId}/relationships`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not load relationships.");
      setData(result);
      setFamily(result.family);
      setTargets({ parentIds: "", childIds: "", siblingIds: "" });
      setMessage(null);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not load relationships."); }
    finally { setLoading(false); }
  }, [citizenId]);
  useEffect(() => { void load(); }, [load]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!data || !family) return;
    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/citizens/${citizenId}/relationships`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ family, revision: data.revision }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save relationships.");
      await load();
      await onSaved();
      setMessage("Family relationships saved for everyone involved.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save relationships."); }
    finally { setSaving(false); }
  }
  const candidateLabel = (candidate: Candidate) => `${candidate.name} · ${tr.race(candidate.race)}, ${tr.age(candidate.age)}${candidate.deceased ? tr(" · Deceased") : ""}${candidate.draft ? tr(" · Draft") : ""}`;
  return (
    <form onSubmit={save} className={`citizen-experience-editor citizen-relationships-editor ${parchment ? "is-parchment" : "is-admin"}`}>
      <h3>{tr("DM · Family relationships")}</h3>
      <p>{tr("Family links update both profiles. Add siblings directly when their parents are unknown; shared parents also establish sibling relationships automatically.")}</p>
      {loading && <p role="status">{tr("Loading family…")}</p>}
      {!loading && data && family && <fieldset disabled={saving}>
        <label htmlFor={`spouse-${citizenId}`}>{tr("Spouse")}</label>
        <select id={`spouse-${citizenId}`} value={family.spouseId ?? ""} onChange={(event) => setFamily({ ...family, spouseId: event.target.value ? Number(event.target.value) : null })}>
          <option value="">{tr("No spouse")}</option>
          {family.spouseId && !data.candidates.some((c) => c.id === family.spouseId) && <option value={family.spouseId}>{tr("Missing citizen #")}{family.spouseId} {tr("— select No spouse to clear")}</option>}
          {data.candidates.map((candidate) => <option key={candidate.id} value={candidate.id} disabled={candidate.spouseId !== null && candidate.spouseId !== citizenId}>{tr(candidateLabel(candidate))}{candidate.spouseId !== null && candidate.spouseId !== citizenId ? tr(" · Already married") : ""}</option>)}
        </select>
        {([['parentIds', 'Parents', 'parent'], ['childIds', 'Children', 'child'], ['siblingIds', 'Siblings', 'sibling']] as const).map(([field, title, singular]) => <div key={field} className="citizen-family-field">
          <label htmlFor={`${field}-${citizenId}`}>{tr(title)}</label>
          {field === "siblingIds" && data.inferredSiblings.length > 0 && <p>{tr("From shared parents:")} {tr(data.inferredSiblings.map((sibling) => sibling.name).join(", "))}{tr(". Change the parent links to change these relationships.")}</p>}
          {family[field].length > 0 && <ul className="citizen-family-chips">{family[field].map((id) => {
            const name = data.candidates.find((candidate) => candidate.id === id)?.name ?? `Citizen #${id}`;
            return <li key={id}><span>{tr(name)}</span><button type="button" aria-label={tr.format("Remove {0} {1}", singular, name)} onClick={() => setFamily({ ...family, [field]: family[field].filter((value) => value !== id) })}><X size={12} /></button></li>;
          })}</ul>}
          <div className="citizen-family-add">
            <select id={`${field}-${citizenId}`} value={targets[field]} onChange={(event) => setTargets({ ...targets, [field]: event.target.value })}>
              <option value="">{tr("Choose")} {tr(singular)}…</option>
              {data.candidates.filter((candidate) => !family[field].includes(candidate.id) && (field !== "siblingIds" || !data.inferredSiblings.some((sibling) => sibling.id === candidate.id))).map((candidate) => <option key={candidate.id} value={candidate.id}>{tr(candidateLabel(candidate))}</option>)}
            </select>
            <button type="button" disabled={!targets[field]} onClick={() => { setFamily({ ...family, [field]: [...family[field], Number(targets[field])] }); setTargets({ ...targets, [field]: "" }); }}>{tr("Add")} {tr(singular)}</button>
          </div>
        </div>)}
        <div className="citizen-experience-buttons">
          <button type="submit">{saving ? tr("Saving…") : tr("Save relationships")}</button>
          <button type="button" onClick={onCancel}>{tr("Close editor")}</button>
          <button type="button" onClick={() => void load()}>{tr("Reload current values")}</button>
        </div>
      </fieldset>}
      {message && <p role="status">{tr(message)}</p>}
      {!data && !loading && <button type="button" onClick={() => void load()}>{tr("Try again")}</button>}
    </form>
  );
}
