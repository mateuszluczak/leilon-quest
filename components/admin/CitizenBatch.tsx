"use client";
import { useState } from "react";
import { Dices, X } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { BATCH_LIMIT, rollCitizen, rollTrait, rollTraits, type Candidate } from "@/lib/citizen-batch";
import { compatibleTraits, MAX_TRAITS, RACES, TRAIT_IDS, TRAITS, type TraitId } from "@/lib/traits";
import Editor from "./Editor";

export default function CitizenBatch({ citizens, close, saved }: {
  citizens: { firstName: string; lastName: string }[];
  close: () => void;
  saved: () => void;
}) {
  const tr = useTranslation();
  const pl = tr.language === "pl";
  const [amount, setAmount] = useState("5");
  const [rows, setRows] = useState<Candidate[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const count = Number(amount);
  const valid = Number.isInteger(count) && count >= 1 && count <= BATCH_LIMIT;
  const rollLabel = pl ? "Losuj ponownie" : "Reroll";

  function generate() {
    if (!valid) return;
    const next: Candidate[] = [];
    while (next.length < count) next.push(rollCitizen([...citizens, ...next]));
    setRows(next);
    setError("");
  }

  function replace(index: number, person: Candidate) {
    setRows(rows.map((row, i) => i === index ? person : row));
  }

  async function approve() {
    if (busy || editing !== null || !rows.length) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/citizens/batch", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(rows),
      });
      if (!response.ok) throw new Error();
      saved();
    } catch {
      setError(pl ? "Nie udało się potwierdzić zapisu grupy. Sprawdź listę mieszkańców." : "Could not confirm the save. Check the citizen list.");
      setBusy(false);
    }
  }

  return <Editor title={pl ? "Nowi mieszkańcy" : "New citizens"} close={() => { if (!busy) close(); }}>
    <fieldset disabled={busy} className="min-w-0 space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <label>{pl ? "Liczba osób" : "Group size"} (1–{BATCH_LIMIT})
          <input type="number" min={1} max={BATCH_LIMIT} value={amount}
            onChange={event => setAmount(event.target.value)}
            className="ml-2 w-20 rounded border border-stone-600 bg-stone-900 px-2"/>
        </label>
        <button type="button" disabled={!valid || editing !== null} onClick={generate}
          className="flex items-center gap-2 rounded border border-stone-600 px-3 text-amber-200 disabled:opacity-40">
          <Dices size={16}/>{rows.length ? (pl ? "Losuj grupę od nowa" : "Reroll group") : (pl ? "Wylosuj grupę" : "Generate group")}
        </button>
      </div>
      <p className="text-xs text-stone-400">{pl
        ? "Każda osoba losuje od 0 do 3 cech. Kliknij cechę, aby ją zmienić, lub kostkę, aby wylosować inną osobę. Gracze odkryją cechy z czasem."
        : "Each person gets 0–3 traits. Click a trait to reroll it or the dice to replace a person. Players discover traits over time."}</p>
      <ol className="divide-y divide-stone-700">
        {rows.map((person, index) => {
          const name = person.firstName + " " + person.lastName;
          if (editing === index) return <li key={index} className="py-2">
            <CandidateEditor initial={person} cancel={() => setEditing(null)}
              apply={candidate => { replace(index, candidate); setEditing(null); }} />
          </li>;
          return <li key={index} className="py-2">
            <fieldset disabled={editing !== null} className="min-w-0 disabled:opacity-60">
            <div className="flex items-center gap-2">
              <div className="flex flex-1 flex-wrap items-baseline gap-x-3">
                <strong>{name}</strong>
                <span className="text-xs text-stone-400">{tr.race(person.race)} · {tr(person.gender)} · {tr.age(person.age)}</span>
              </div>
              <button type="button" className="rounded border border-stone-600 px-2 text-xs text-amber-200"
                onClick={() => setEditing(index)}>{pl ? "Edytuj" : "Edit"}</button>
              <button type="button" aria-label={rollLabel + " · " + name} title={rollLabel}
                className="px-2 text-amber-300" onClick={() => replace(index, rollCitizen([...citizens, ...rows]))}><Dices size={17}/></button>
              <button type="button" aria-label={(pl ? "Pomiń " : "Exclude ") + name} className="px-2 text-stone-400"
                onClick={() => setRows(rows.filter((_, i) => i !== index))}><X size={16}/></button>
            </div>
            <div className="flex flex-wrap gap-1">
              {!person.traits.length && <span className="self-center text-xs italic text-stone-400">{pl ? "Brak cech" : "No traits"}</span>}
              {person.traits.map(id => <button key={id} type="button" title={tr(TRAITS[id].effect)}
                className="rounded border border-stone-700 bg-stone-900 px-2 text-xs text-stone-200 hover:border-amber-600"
                onClick={() => {
                  const next = rollTrait(person.traits.filter(other => other !== id), id);
                  replace(index, {...person, traits: person.traits.map(old => old === id ? next : old)});
                }}>{tr(TRAITS[id].name)}</button>)}
              <button type="button" className="px-2 text-xs text-amber-300" onClick={() => replace(index, {...person, traits: rollTraits()})}>
                {pl ? "Losuj cechy" : "Reroll traits"}
              </button>
            </div>
            </fieldset>
          </li>;
        })}
      </ol>
      {editing === null && rows.length > 0 && <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t border-stone-700 bg-stone-900 p-2">
        {error && <p role="alert" className="w-full text-red-300">{error}</p>}
        <button type="button" onClick={close} className="px-2">{tr("Cancel")}</button>
        <button type="button" onClick={approve} className="rounded bg-amber-700 px-3 font-semibold text-white disabled:opacity-50">
          {busy ? tr("Adding…") : (pl ? "Zatwierdź i dodaj" : "Approve and add") + " (" + rows.length + ")"}
        </button>
      </div>}
    </fieldset>
  </Editor>;
}

function CandidateEditor({ initial, apply, cancel }: {
  initial: Candidate;
  apply: (person: Candidate) => void;
  cancel: () => void;
}) {
  const tr = useTranslation();
  const pl = tr.language === "pl";
  const [draft, setDraft] = useState(initial);
  const [age, setAge] = useState(String(initial.age));
  const field = "mt-1 block w-full rounded border border-stone-600 bg-stone-900 px-2 text-sm text-stone-100";
  const firstName = draft.firstName.trim();
  const lastName = draft.lastName.trim();

  return <form className="space-y-3 rounded border border-amber-800 bg-stone-950/50 p-3 text-xs text-stone-300"
    onSubmit={event => {
      event.preventDefault();
      if (firstName && lastName) apply({...draft, firstName, lastName, age: Number(age)});
    }}>
    <div className="grid grid-cols-2 gap-2">
      {(["firstName", "lastName"] as const).map(key => (
        <label key={key}>{tr(key === "firstName" ? "First name" : "Last name")}
          <input className={field} required maxLength={80} pattern=".*\S.*" value={draft[key]}
            onChange={event => setDraft({...draft, [key]: event.target.value})}/>
        </label>
      ))}
    </div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      <label>{pl ? "Rasa" : "Race"}
        <select className={field} value={draft.race}
          onChange={event => setDraft({...draft, race: event.target.value as Candidate["race"]})}>
          {RACES.map(race => <option key={race} value={race}>{tr.race(race)}</option>)}
        </select>
      </label>
      <label>{pl ? "Płeć" : "Gender"}
        <select className={field} value={draft.gender}
          onChange={event => setDraft({...draft, gender: event.target.value as Candidate["gender"]})}>
          <option value="female">{tr("Female")}</option>
          <option value="male">{tr("Male")}</option>
        </select>
      </label>
      <label>{pl ? "Wiek" : "Age"}
        <input className={field} required type="number" min={0} max={120} step={1} value={age}
          onChange={event => setAge(event.target.value)}/>
      </label>
    </div>
    <fieldset className="grid gap-2 sm:grid-cols-3">
      <legend>{pl ? "Cechy" : "Traits"} ({draft.traits.length}/{MAX_TRAITS})</legend>
      {Array.from({ length: MAX_TRAITS }, (_, slot) => {
        const others = draft.traits.filter((_, i) => i !== slot);
        return <select key={slot} className={field} value={draft.traits[slot] ?? ""}
          aria-label={(pl ? "Cecha " : "Trait ") + (slot + 1)}
          onChange={event => {
            const id = event.target.value as TraitId | "";
            const traits = [...others];
            if (id) traits.splice(slot, 0, id);
            setDraft({...draft, traits});
          }}>
          <option value="">{pl ? "Brak cechy" : "No trait"}</option>
          {TRAIT_IDS.filter(id => compatibleTraits([...others, id])).map(id =>
            <option key={id} value={id}>{tr(TRAITS[id].name)}</option>)}
        </select>;
      })}
    </fieldset>
    <div className="flex justify-end gap-3">
      <button type="button" onClick={cancel}>{tr("Cancel")}</button>
      <button type="submit" className="rounded bg-amber-700 px-3 font-semibold text-white">{pl ? "Zastosuj zmiany" : "Apply changes"}</button>
    </div>
  </form>;
}
