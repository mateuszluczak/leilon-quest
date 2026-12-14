"use client";

import { useState } from "react";
import { useMemories } from "@/components/hud/CitizenMemories";
import type { CitizenMemory } from "@/lib/schema";
import { formatHarptosDate } from "@/lib/harptos";

export default function CitizenMemoriesEditor({ citizenId }: { citizenId: number }) {
  const { entries, failed, reload } = useMemories(citizenId);
  const [editing, setEditing] = useState<CitizenMemory | null>(null);
  const [content, setContent] = useState("");
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function select(entry: CitizenMemory | null) {
    setEditing(entry);
    setContent(entry?.content ?? "");
    setDate(entry?.gameDate ?? "");
    setError("");
  }

  async function save(remove = false) {
    if (busy || (remove && (!editing || !confirm("Delete this memory permanently?")))) return;
    setBusy(true);
    setError("");
    const edit = editing ? { memoryId: editing.id, revision: editing.revision } : undefined;
    try {
      const response = await fetch(`/api/admin/citizens/${citizenId}/memories`, {
        method: remove ? "DELETE" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(remove ? edit : { content, gameDate: date || undefined, edit }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "Could not save memory.");
      }
      select(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save memory.");
    } finally {
      await reload();
      setBusy(false);
    }
  }

  return <div className="mt-3 space-y-3 rounded-lg border border-stone-700 bg-stone-950/50 p-4 text-sm">
    <p className="text-amber-300">Players can read these memories once the citizen is published and revealed.</p>
    <textarea className="w-full rounded border border-stone-700 bg-stone-900 p-2" aria-label="Memory"
      rows={3} maxLength={2000} disabled={busy} placeholder="What does this citizen remember?"
      value={content} onChange={e => setContent(e.target.value)} />
    <div className="flex flex-wrap items-center gap-3">
      <label>Game date <input type="date" disabled={busy} value={date} onChange={e => setDate(e.target.value)} /></label>
      <span className="text-xs text-stone-400">{date ? formatHarptosDate(date) : "Current city date"}</span>
      <button type="button" className="text-emerald-400 disabled:opacity-40" disabled={busy || !content.trim()} onClick={() => save()}>
        {editing ? "Save changes" : "Add memory"}
      </button>
      {editing && <>
        <button type="button" disabled={busy} onClick={() => select(null)}>Cancel</button>
        <button type="button" className="text-red-400" disabled={busy} onClick={() => save(true)}>Delete</button>
      </>}
    </div>
    {error && <p role="alert" className="text-red-400">{error}</p>}
    {failed && <button type="button" onClick={reload}>Failed to load memories. Retry</button>}
    {entries?.map(entry => <div key={entry.id} className="border-t border-stone-700 pt-2">
      <button type="button" disabled={busy} className="float-right text-amber-400" onClick={() => select(entry)}>Edit</button>
      <span className="text-xs text-stone-400">{formatHarptosDate(entry.gameDate)}</span>
      <p className="whitespace-pre-wrap break-words">{entry.content}</p>
    </div>)}
  </div>;
}
