"use client";

import { useTranslation } from "@/lib/i18n";
import { useCallback, useEffect, useState } from "react";
import { questCopy, type QuestCopy } from "@/lib/quest-fields";
import type { Quest } from "@/lib/schema";
import { formatHarptosDate } from "@/lib/harptos";
import HarptosDatePicker from "./HarptosDatePicker";

const STATUS_STYLE: Record<string, string> = {
  active:    "bg-amber-900/50 text-amber-400",
  completed: "bg-green-900/50 text-green-400",
  failed:    "bg-red-900/50 text-red-400",
};

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  completed: "Completed",
  failed: "Failed",
};

const field = "rounded border border-stone-700/60 bg-stone-800/60 px-3 py-2 text-sm text-stone-100 placeholder-stone-600 focus:border-amber-600/60 focus:outline-none";

interface QuestManagerProps {
  cityDate: string;
}

const blankCopy: QuestCopy = {description:"", descriptionPl:"", objective:"", objectivePl:"", reward:"", rewardPl:""};

function JournalFields({value, change}: {value:QuestCopy; change:(value:QuestCopy)=>void}) {
  const tr = useTranslation();
  const [pl, setPl] = useState(tr.language === "pl");
  return <section className="space-y-3">
    <div className="flex gap-1">
      {[true,false].map(polish => <button key={String(polish)} type="button" aria-pressed={pl===polish}
        className="rounded border border-stone-700 px-3 py-1 text-xs text-stone-300 aria-pressed:bg-amber-900/50 aria-pressed:text-amber-200"
        onClick={()=>setPl(polish)}>{polish ? "Polski" : "English"}</button>)}
    </div>
    {([["description","Description",5],["objective","Objective",2],["reward","Reward",2]] as const).map(([name,label,rows])=>{
      const key:keyof QuestCopy = pl ? `${name}Pl` : name;
      return <label key={name} className="block text-xs text-stone-300">{tr(label)}
        <textarea value={value[key]} rows={rows} lang={pl?"pl":"en"}
          onChange={e=>change({...value,[key]:e.target.value})} className={`mt-1 block w-full resize-y ${field}`} />
      </label>;
    })}
    <p className="text-xs text-stone-400">{tr("Rewards are descriptive. No resources are transferred automatically.")}</p>
  </section>;
}

export default function QuestManager({ cityDate }: QuestManagerProps) {
  const tr = useTranslation();
  const [quests, setQuests] = useState<Quest[]>([]);
  const [loading, setLoading] = useState(true);

  // Add form
  const [newTitle, setNewTitle] = useState("");
  const [newCopy, setNewCopy] = useState(blankCopy);
  const [newDate, setNewDate] = useState(cityDate);
  const [newExpiry, setNewExpiry] = useState("");
  const [newDraft, setNewDraft] = useState(false);
  const [adding, setAdding] = useState(false);

  // Edit state
  const [editId, setEditId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCopy, setEditCopy] = useState(blankCopy);
  const [editDate, setEditDate] = useState("");
  const [editExpiry, setEditExpiry] = useState("");

  const fetchQuests = useCallback((signal?: AbortSignal) =>
    fetch("/api/quests", { signal })
      .then(res => res.ok ? res.json() : null)
      .then(data => { if (data && !signal?.aborted) setQuests(data.quests); })
      .catch(error => { if (!signal?.aborted) console.error(error); })
      .finally(() => { if (!signal?.aborted) setLoading(false); }), []);

  useEffect(() => {
    const controller = new AbortController();
    void fetchQuests(controller.signal);
    return () => controller.abort();
  }, [fetchQuests]);

  async function addQuest(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    const res = await fetch("/api/admin/quests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTitle,
        ...newCopy,
        dateAdded: newDate || undefined,
        expiresAfterDays: newExpiry ? parseInt(newExpiry) : null,
        draft: newDraft,
      }),
    });
    if (res.ok) {
      setNewTitle("");
      setNewCopy(blankCopy);
      setNewDate(cityDate);
      setNewExpiry("");
      setNewDraft(false);
      await fetchQuests();
    }
    setAdding(false);
  }

  async function setQuestDraft(id: number, draft: boolean) {
    await fetch(`/api/admin/quests/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ draft }),
    });
    await fetchQuests();
  }

  async function updateStatus(id: number, status: string) {
    await fetch(`/api/admin/quests/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await fetchQuests();
  }

  function startEdit(q: Quest) {
    setEditId(q.id);
    setEditTitle(q.title);
    setEditCopy({...blankCopy, ...questCopy(q)});
    setEditDate(q.dateAdded);
    setEditExpiry(q.expiresAfterDays != null ? String(q.expiresAfterDays) : "");
  }

  async function saveEdit(id: number) {
    const response = await fetch(`/api/admin/quests/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editTitle,
        ...editCopy,
        dateAdded: editDate || undefined,
        expiresAfterDays: editExpiry ? parseInt(editExpiry) : null,
      }),
    });
    if (!response.ok) return;
    setEditId(null);
    await fetchQuests();
  }

  async function deleteQuest(id: number, title: string) {
    if (!confirm(tr.format("Delete quest \"{0}\"?", title))) return;
    await fetch(`/api/admin/quests/${id}`, { method: "DELETE" });
    await fetchQuests();
  }

  return (
    <div className="space-y-6">
      {/* Add quest form */}
      <div className="rounded-xl border border-stone-700/50 bg-stone-900/50 p-4">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-widest text-stone-500">{tr("New Quest")}</h3>
        <form onSubmit={addQuest} className="space-y-3">
          <input
            type="text"
            placeholder={tr("Quest title")}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            required
            className={`w-full ${field}`}
          />
          <JournalFields value={newCopy} change={setNewCopy} />
          <div className="flex flex-wrap gap-3">
            <div className="flex flex-col gap-1 flex-1 min-w-[250px]">
              <label className="text-[10px] font-semibold uppercase tracking-widest text-stone-500">{tr("Date posted")}</label>
              <HarptosDatePicker value={newDate} onChange={setNewDate} />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-semibold uppercase tracking-widest text-stone-500">{tr("Expires after (days)")}</label>
              <input
                type="number"
                min={1}
                value={newExpiry}
                onChange={(e) => setNewExpiry(e.target.value)}
                placeholder={tr("None")}
                className={`${field} w-28`}
              />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={adding || !newTitle.trim()}
              className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-600 disabled:opacity-40"
            >
              {adding ? tr("Adding…") : newDraft ? tr("Save Draft") : tr("Add Quest")}
            </button>
            <label className="flex items-center gap-1.5 cursor-pointer text-xs text-stone-400 hover:text-stone-200 select-none">
              <input
                type="checkbox"
                checked={newDraft}
                onChange={(e) => setNewDraft(e.target.checked)}
                className="accent-amber-600"
              />
              {tr("Save as draft")}
            </label>
          </div>
        </form>
      </div>

      {/* Quest list */}
      {loading ? (
        <p className="text-sm text-stone-500 italic">{tr("Loading…")}</p>
      ) : quests.length === 0 ? (
        <p className="text-sm text-stone-500 italic">{tr("No quests yet.")}</p>
      ) : (
        <div className="space-y-3">
          {quests.map((q) => (
            <div
              key={q.id}
              className="rounded-xl border border-stone-700/50 bg-stone-900/50 p-4"
            >
              {editId === q.id ? (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className={`w-full ${field}`}
                  />
                  <JournalFields value={editCopy} change={setEditCopy} />
                  <div className="flex flex-wrap gap-3">
                    <div className="flex flex-col gap-1 flex-1 min-w-[250px]">
                      <label className="text-[10px] font-semibold uppercase tracking-widest text-stone-500">{tr("Date posted")}</label>
                      <HarptosDatePicker value={editDate} onChange={setEditDate} />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-semibold uppercase tracking-widest text-stone-500">{tr("Expires after (days)")}</label>
                      <input
                        type="number"
                        min={1}
                        value={editExpiry}
                        onChange={(e) => setEditExpiry(e.target.value)}
                        placeholder={tr("None")}
                        className={`${field} w-28`}
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => saveEdit(q.id)}
                      disabled={!editTitle.trim()}
                      className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-600 disabled:opacity-40"
                    >
                      {tr("Save")}
                    </button>
                    <button
                      onClick={() => setEditId(null)}
                      className="rounded-lg border border-stone-700 px-3 py-1.5 text-xs text-stone-400 transition hover:border-stone-500 hover:text-stone-200"
                    >
                      {tr("Cancel")}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-stone-200">{tr.quest(q.title)}</span>
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${STATUS_STYLE[q.status]}`}>
                          {tr(STATUS_LABEL[q.status])}
                        </span>
                        {q.draft === 1 && (
                          <span
                            className="rounded border border-dashed border-stone-500 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-stone-400"
                            title={tr("Hidden from players until published")}
                          >
                            {tr("Draft")}
                          </span>
                        )}
                      </div>
                      {(q.description || q.descriptionPl) && (
                        <p className="mt-1 line-clamp-2 text-xs text-stone-400">{tr.questDescription(q)}</p>
                      )}
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
                        <span className="text-[10px] text-stone-600">{tr("Posted")} {formatHarptosDate(q.dateAdded)}</span>
                        {q.expiresAfterDays != null && (
                          <span className="text-[10px] text-amber-700/70">
                            {tr("Expires after")} {q.expiresAfterDays} {tr.noun(q.expiresAfterDays, "day")}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        onClick={() => startEdit(q)}
                        className="rounded p-1 text-stone-600 hover:text-amber-400 transition text-xs"
                        title={tr("Edit quest")}
                      >
                        ✎
                      </button>
                      <button
                        onClick={() => deleteQuest(q.id, q.title)}
                        className="rounded p-1 text-stone-600 hover:text-red-400 transition"
                        title={tr("Delete quest")}
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  {/* Status buttons */}
                  <div className="flex flex-wrap gap-2">
                    {q.status !== "active" && (
                      <StatusBtn label={tr("Mark Active")} onClick={() => updateStatus(q.id, "active")} />
                    )}
                    {q.status !== "completed" && (
                      <StatusBtn label={tr("Complete")} onClick={() => updateStatus(q.id, "completed")} green />
                    )}
                    {q.status !== "failed" && (
                      <StatusBtn label={tr("Fail")} onClick={() => updateStatus(q.id, "failed")} danger />
                    )}
                    <StatusBtn
                      label={q.draft ? tr("Publish") : tr("Move to Drafts")}
                      onClick={() => setQuestDraft(q.id, !q.draft)}
                      green={!!q.draft}
                    />
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusBtn({
  label,
  onClick,
  green,
  danger,
}: {
  label: string;
  onClick: () => void;
  green?: boolean;
  danger?: boolean;
}) {
  const tr = useTranslation();
  const style = danger
    ? "border-red-900/50 text-red-400 hover:border-red-700"
    : green
    ? "border-green-900/50 text-green-400 hover:border-green-700"
    : "border-stone-700 text-stone-400 hover:border-stone-500 hover:text-stone-200";

  return (
    <button
      onClick={onClick}
      className={`rounded-lg border px-3 py-1 text-xs font-semibold transition ${style}`}
    >
      {tr(label)}
    </button>
  );
}
