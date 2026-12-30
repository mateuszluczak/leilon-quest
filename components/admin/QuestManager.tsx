"use client";

import { useTranslation } from "@/lib/i18n";
import { useCallback, useEffect, useState } from "react";
import { questCopy, questFields, type QuestCopy } from "@/lib/quest-fields";
import type { Quest } from "@/lib/schema";
import { addDays, formatHarptosDate } from "@/lib/harptos";
import HarptosDatePicker from "./HarptosDatePicker";

import { Clock, Pencil, Plus, Trash2 } from "lucide-react";
import Editor from "./Editor";
import styles from "./QuestManager.module.css";

const filters = {
  all: "All",
  active: "Active",
  draft: "Drafts",
  completed: "Completed",
  failed: "Failed",
  expired: "Expired",
} as const;
type Filter = keyof typeof filters;
const statuses = ["active", "completed", "failed"] as const;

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
    {([["description","Description",4],["objective","Objective",2],["reward","Reward",2]] as const).map(([name,label,rows])=>{
      const key:keyof QuestCopy = pl ? `${name}Pl` : name;
      return <label key={name} className="block text-xs text-stone-300">{tr(label)}
        <textarea value={value[key]} rows={rows} lang={pl?"pl":"en"}
          onChange={e=>change({...value,[key]:e.target.value})} className={`mt-1 block w-full resize-y ${field}`} />
      </label>;
    })}
    <p className="text-xs text-stone-400">{tr("Rewards are descriptive. No resources are transferred automatically.")}</p>
  </section>;
}

type Change = { method: "POST" | "PATCH" | "DELETE"; id?: number; body?: object };

function QuestEditor({ quest, cityDate, close, save, busy, error }: {
  quest: Quest | null;
  cityDate: string;
  close: () => void;
  save: (change: Change) => void;
  busy: boolean;
  error: string;
}) {
  const tr = useTranslation();
  const pl = tr.language === "pl";
  const [title, setTitle] = useState(quest?.title ?? "");
  const [copy, setCopy] = useState({ ...blankCopy, ...questCopy(quest ?? {}) });
  const [date, setDate] = useState(quest?.dateAdded ?? cityDate);
  const [expiry, setExpiry] = useState(quest?.expiresAfterDays?.toString() ?? "");
  const [draft, setDraft] = useState(false);
  const [dirty, setDirty] = useState(false);

  function cancel() {
    if (busy) return;
    if (!dirty || confirm(pl ? "Porzucić niezapisane zmiany?" : "Discard unsaved changes?")) close();
  }

  return (
    <Editor title={tr(quest ? "Edit quest" : "New Quest")} close={cancel}>
      <form className={styles.form} onChange={() => setDirty(true)} onSubmit={e => {
        e.preventDefault();
        if (busy || !title.trim()) return;
        const body = { title, ...copy, dateAdded: date, expiresAfterDays: expiry ? Number(expiry) : null };
        save(quest ? { method: "PATCH", id: quest.id, body } : { method: "POST", body: { ...body, draft } });
      }}>
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          <label className="block text-xs text-stone-300">
            {tr("Quest title")}
            <input required value={title} onChange={e => setTitle(e.target.value)} className={field + " mt-1 block w-full"} />
          </label>
          <JournalFields value={copy} change={setCopy} />
          <div className="flex flex-wrap gap-3 text-xs text-stone-300">
            <div className="flex-auto space-y-1">
              <div>{tr("Date posted")}</div>
              <HarptosDatePicker value={date} onChange={setDate}/>
            </div>
            <label>
              {tr("Expires after (days)")}
              <input type="number" min={1} step={1} value={expiry} placeholder={tr("None")}
                className={field + " mt-1 block w-full"} onChange={e => setExpiry(e.target.value)}/>
            </label>
          </div>
          {!quest && (
            <label className="flex items-center gap-2 text-sm" title={tr("Hidden from players until published")}>
              <input type="checkbox" checked={draft} onChange={e => setDraft(e.target.checked)} />
              {tr("Save as draft")}
            </label>
          )}
        </fieldset>
        <footer>
          {error && <p role="alert" className="w-full text-orange-300">{error}</p>}
          {quest && (
            <button type="button" className={styles.remove} aria-label={tr("Delete quest")} title={tr("Delete quest")}
              disabled={busy} onClick={() => {
                if (confirm(tr.format('Delete quest "{0}"?', tr.quest(quest.title)))) save({method: "DELETE", id: quest.id});
              }}>
              <Trash2 size={16}/>
            </button>
          )}
          <button type="button" onClick={cancel} disabled={busy}>{tr("Cancel")}</button>
          <button type="submit" disabled={busy || !title.trim()}>
            {tr(busy ? "Saving…" : quest ? "Save" : draft ? "Save Draft" : "Publish")}
          </button>
        </footer>
      </form>
    </Editor>
  );
}

function searchable(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replaceAll("ł", "l");
}

export default function QuestManager({ cityDate }: QuestManagerProps) {
  const tr = useTranslation();
  const pl = tr.language === "pl";
  const [quests, setQuests] = useState<Quest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [editor, setEditor] = useState<Quest | null | undefined>(undefined);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch("/api/quests", { signal });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (signal?.aborted) return;
      setQuests(data.quests);
      setLoadError(false);
    } catch {
      if (!signal?.aborted) setLoadError(true);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  function open(quest?: Quest | null) {
    setError("");
    setEditor(quest);
  }

  function clearFilters() {
    setFilter("all");
    setQuery("");
  }

  async function save({ method, id, body }: Change) {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/quests" + (id == null ? "" : "/" + id), {
        method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(tr(data?.error ?? "Failed to save."));
        return;
      }
      open();
      if (method === "POST") clearFilters();
      await load();
    } catch {
      setError(tr("Network error."));
    } finally {
      setSaving(false);
    }
  }

  const search = searchable(query.trim());
  const rows = quests.map(quest => {
    const due = quest.expiresAfterDays == null ? null : addDays(quest.dateAdded, quest.expiresAfterDays);
    const expired = quest.status === "active" && due !== null && due <= cityDate;
    const group = quest.draft ? "draft" : expired ? "expired" : quest.status;
    return { quest, due, expired, group };
  }).filter(({ quest }) => !search || [quest.title, tr.quest(quest.title), ...questFields.map(k => quest[k])]
    .some(text => text && searchable(text).includes(search)));

  const visible = rows.filter(row => filter === "all" || row.group === filter)
    .sort((a, b) => {
      if (a.group === "active" && b.group === "active") {
        const byDue = (a.due ?? "9999").localeCompare(b.due ?? "9999");
        if (byDue) return byDue;
      }
      return Number(b.group === "active") - Number(a.group === "active")
        || b.quest.dateAdded.localeCompare(a.quest.dateAdded) || b.quest.id - a.quest.id;
    });

  return (
    <div data-manager>
      <div data-toolbar className={styles.toolbar}>
        <input type="search" value={query} onChange={e => setQuery(e.target.value)}
          aria-label={tr("Search by title or description…")} placeholder={tr("Search by title or description…")}/>
        <select aria-label={tr("Status")} value={filter} onChange={e => setFilter(e.target.value as Filter)}>
          {Object.entries(filters).map(([key, name]) =>
            <option key={key} value={key}>{tr(name)} ({key === "all" ? rows.length : rows.filter(row => row.group === key).length})</option>
          )}
        </select>
        <button className="flex items-center gap-2" onClick={() => open(null)} disabled={saving || loading || loadError}>
          <Plus size={16}/>{tr("New Quest")}
        </button>
      </div>
      {error && editor === undefined && <p className="text-orange-300" role="alert">{error}</p>}
      {loadError ? (
        <div data-controls role="alert">
          {pl ? "Nie udało się wczytać listy zadań." : "Could not load quests."}
          <button disabled={loading} onClick={() => { setLoading(true); void load(); }}>
            {pl ? "Spróbuj ponownie" : "Retry"}
          </button>
        </div>
      ) : loading ? <p role="status">{tr("Loading…")}</p> : !visible.length ? (
        <div data-controls role="status">
          {quests.length ? (pl ? "Brak pasujących zadań." : "No matching quests.") : tr("No quests yet.")}
          {(filter !== "all" || query) && <button onClick={clearFilters}>{pl ? "Wyczyść filtry" : "Clear filters"}</button>}
        </div>
      ) : (
        <div data-workspace>
          <div data-list>
            <div className={styles.entries} aria-busy={saving}>
              {visible.map(({ quest: q, expired, due }) => (
                <article key={q.id} data-draft={!!q.draft}>
                  <button className={styles.record} disabled={saving} onClick={() => open(q)}
                    aria-label={tr("Edit quest") + " · " + tr.quest(q.title)}>
                    <div className="flex items-center gap-2">
                      <strong>{tr.quest(q.title)}</strong>
                      <Pencil size={14} className="shrink-0 text-stone-400"/>
                      {!!q.draft && <span className={styles.draft} title={tr("Hidden from players until published")}>{tr("Draft")}</span>}
                    </div>
                    {(q.description || q.descriptionPl) && <p className="line-clamp-1">{tr.questDescription(q)}</p>}
                    <div className={styles.dates}>
                      <span>{tr("Posted")} {formatHarptosDate(q.dateAdded)}</span>
                      {due && (
                        <span className={expired ? "text-red-300" : "text-amber-200"}>
                          <Clock size={12}/>{expired ? tr("Expired") : (pl ? "Termin" : "Due")} · {formatHarptosDate(due)}
                        </span>
                      )}
                    </div>
                  </button>
                  <div className={styles.tools}>
                    <select value={q.status} data-status={q.status} disabled={saving} aria-label={tr("Status") + " · " + tr.quest(q.title)}
                      onChange={e => void save({method: "PATCH", id: q.id, body: {status: e.target.value}})}>
                      {statuses.map(status => <option key={status} value={status}>{tr(filters[status])}</option>)}
                    </select>
                    <button disabled={saving} onClick={() => void save({method: "PATCH", id: q.id, body: {draft: !q.draft}})}>
                      {tr(q.draft ? "Publish" : "Move to Drafts")}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      )}
      {editor !== undefined && (
        <QuestEditor quest={editor} cityDate={cityDate} close={() => open()} busy={saving} save={save} error={error}/>
      )}
    </div>
  );
}
