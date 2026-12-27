"use client";

import { useCityUpdate } from "@/lib/sseClient";
import { useTranslation } from "@/lib/i18n";
import { displayRecord } from "@/lib/resource-display";

import { useCallback, useEffect, useState } from "react";
import type { TownRecord } from "@/lib/schema";
import { formatHarptosDate } from "@/lib/harptos";
import HarptosDatePicker from "./HarptosDatePicker";

const TYPE_STYLES: Record<string, string> = {
  upgrade:      "bg-amber-900/40 text-amber-400",
  resource:     "bg-sky-900/40 text-sky-400",
  morale:       "bg-emerald-900/40 text-emerald-400",
  time_advance: "bg-violet-900/40 text-violet-400",
  population:   "bg-green-900/40 text-green-400",
  quest:        "bg-orange-900/40 text-orange-400",
  stash:        "bg-yellow-900/40 text-yellow-400",
  npc:          "bg-pink-900/40 text-pink-400",
  dm_note:      "bg-stone-700/60 text-stone-300",
  experience:   "bg-amber-900/40 text-amber-300",
  relationships: "bg-rose-900/40 text-rose-300",
};

const TYPE_LABEL: Record<string, string> = {
  upgrade:      "Upgrade",
  resource:     "Resource",
  morale:       "Morale",
  time_advance: "Morning report",
  population:   "Population",
  event:        "Events",
  quest:        "Quest",
  stash:        "Stash",
  npc:          "NPC",
  dm_note:      "DM Note",
  experience:   "Experience (DM)",
  relationships: "Family (DM)",
};

// All categories available for manual note creation
const MANUAL_TYPES = [
  "dm_note",
  "upgrade",
  "resource",
  "time_advance",
  "population",
  "quest",
  "stash",
  "npc",
] as const;

interface TownRecordsProps {
  cityDate: string;
}

export default function TownRecords({ cityDate }: TownRecordsProps) {
  const tr = useTranslation();
  const [records, setRecords] = useState<TownRecord[]>([]);
  const [query,setQuery] = useState("");
  const [day,setDay] = useState("");
  const [error,setError] = useState(false);
  const pl = tr.language==="pl";
  const [filter, setFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);

  // Create form state
  const [createOpen, setCreateOpen] = useState(false);
  const [newDate, setNewDate] = useState(cityDate);
  const [newType, setNewType] = useState<string>("dm_note");
  const [newDesc, setNewDesc] = useState("");
  const [creating, setCreating] = useState(false);

  // Edit state
  const [editId, setEditId] = useState<number | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editType, setEditType] = useState<string>("dm_note");
  const [editDesc, setEditDesc] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchRecords = useCallback(async () => {
    const res = await fetch("/api/admin/records");
    if (res.ok) {
      const data = await res.json();
      setRecords(data.records);
    }
    setLoading(false);
  }, []);

  useCityUpdate(fetchRecords);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/records", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load records");
        return response.json();
      })
      .then((data) => {
        if (!controller.signal.aborted) { setRecords(data.records); setLoading(false); }
      })
      .catch(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  async function createRecord(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    const res = await fetch("/api/admin/records", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gameDate: newDate, description: newDesc, type: newType }),
    });
    if (res.ok) {
      setNewDate(cityDate);
      setNewType("dm_note");
      setNewDesc("");
      setCreateOpen(false);
      await fetchRecords();
    }
    setCreating(false);
    setError(!res.ok);
  }

  function startEdit(r: TownRecord) {
    setEditId(r.id);
    setEditDate(r.gameDate);
    setEditType(r.type);
    setEditDesc(pl ? r.descriptionPl || r.description : r.description);
  }

  async function saveEdit(id: number) {
    setSaving(true);
    const response = await fetch(`/api/admin/records/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gameDate: editDate, ...(pl ? {descriptionPl:editDesc} : {description:editDesc}), type: editType }),
    });
    setSaving(false);
    setError(!response.ok);
    if (!response.ok) return;
    setEditId(null);
    await fetchRecords();
  }

  async function deleteRecord(id: number) {
    if (!confirm(tr("Delete this record?"))) return;
    const response = await fetch(`/api/admin/records/${id}`, { method: "DELETE" });
    setError(!response.ok);
    await fetchRecords();
  }

  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set());

  function toggleDate(date: string) {
    setExpandedDates((prev) => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  }

  const types = ["all", ...Array.from(new Set(records.map((r) => r.type)))];
  const needle = query.trim().toLocaleLowerCase();
  const visible = records.filter(r=>(filter==="all" || r.type===filter) && (!day || day===r.gameDate) &&
    (!needle || [r.description,r.descriptionPl,formatHarptosDate(r.gameDate),tr.record(r.type,displayRecord(r),r.descriptionPl)]
      .some(value=>value?.toLocaleLowerCase().includes(needle))));

  // Group records by game date, preserving existing order
  const groups: { date: string; records: TownRecord[] }[] = [];
  const groupMap = new Map<string, TownRecord[]>();
  for (const r of visible) {
    if (!groupMap.has(r.gameDate)) {
      const arr: TownRecord[] = [];
      groupMap.set(r.gameDate, arr);
      groups.push({ date: r.gameDate, records: arr });
    }
    groupMap.get(r.gameDate)!.push(r);
  }

  const COLLAPSE_THRESHOLD = 2;

  const inputCls = "rounded-lg border border-stone-700/60 bg-stone-800/60 px-3 py-2 text-sm text-stone-100 placeholder-stone-600 focus:border-amber-600/60 focus:outline-none";

  return (
    <div className="space-y-4">
      {/* Top bar: filter + create */}
      <div data-toolbar>
        <button onClick={()=>setCreateOpen(!createOpen)}>{createOpen ? tr("Cancel") : tr("+ Add Note")}</button>
        <input type="search" placeholder={tr("Search records…")} value={query} onChange={e=>setQuery(e.target.value)}/>
        <select aria-label={tr("Category")} value={filter} onChange={e=>setFilter(e.target.value)}>
          {types.map(t=><option key={t} value={t}>{t==="all" ? (pl?"Wszystkie kategorie":"All categories") : tr(TYPE_LABEL[t]??t)}</option>)}
        </select>
        <select aria-label={tr("Date")} value={day} onChange={e=>setDay(e.target.value)}>
          <option value="">{pl?"Wszystkie daty":"All dates"}</option>
          {Array.from(new Set(records.map(r=>r.gameDate))).map(d=><option key={d} value={d}>{formatHarptosDate(d)}</option>)}
        </select>
        <span>{visible.length} / {records.length}</span>
      </div>
      {error && <p role="alert" className="text-red-300">{pl?"Nie udało się zapisać zmiany.":"Could not save changes."}</p>}

      {/* Create form */}
      {createOpen && (
        <form onSubmit={createRecord} className="rounded-xl border border-stone-700/50 bg-stone-900/40 p-4 space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-stone-500">{tr("New Record")}</p>
          <div className="flex flex-wrap gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-semibold uppercase tracking-widest text-stone-500">{tr("Category")}</label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value)}
                className={inputCls}
              >
                {MANUAL_TYPES.map((t) => (
                  <option key={t} value={t}>{tr(TYPE_LABEL[t] ?? t)}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-semibold uppercase tracking-widest text-stone-500">{tr("Date")}</label>
              <HarptosDatePicker value={newDate} onChange={setNewDate} />
            </div>
          </div>
          <textarea
            required
            placeholder={tr("Record description…")}
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            rows={2}
            className={`${inputCls} w-full resize-none`}
          />
          <button
            type="submit"
            disabled={creating || !newDate || !newDesc.trim()}
            className="rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-amber-100 transition hover:bg-amber-600 disabled:opacity-40"
          >
            {creating ? tr("Adding…") : tr("Add Record")}
          </button>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-stone-500 italic">{tr("Loading records…")}</p>
      ) : visible.length === 0 ? (
        <p className="text-sm text-stone-500 italic">{tr("No records yet.")}</p>
      ) : (
        <div className="space-y-4">
          {groups.map(({ date, records: dayRecords }) => {
            const isExpanded = !!needle || !!day || expandedDates.has(date);
            const hidden = dayRecords.length - COLLAPSE_THRESHOLD;
            const shownRecords = isExpanded
              ? dayRecords
              : dayRecords.slice(0, COLLAPSE_THRESHOLD);

            return (
              <div key={date}>
                {/* Date header */}
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-stone-500">
                    {formatHarptosDate(date)}
                  </span>
                  <div className="flex-1 border-t border-stone-800/80" />
                </div>

                {/* Records for this day */}
                <div className="space-y-1.5">
                  {shownRecords.map((record) => (
                    <div
                      key={record.id}
                      className="flex flex-wrap items-start gap-3 rounded-lg border border-stone-800/60 bg-stone-900/40 p-3"
                    >
                      {/* Type badge */}
                      <span
                        className={`mt-0.5 h-fit shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${TYPE_STYLES[record.type] ?? "bg-stone-800 text-stone-400"}`}
                      >
                        {tr(TYPE_LABEL[record.type] ?? record.type)}
                      </span>

                      {/* Content */}
                      {editId === record.id ? (
                        <div className="min-w-0 basis-full space-y-2">
                          <div className="flex flex-wrap gap-3">
                            <div className="flex flex-col gap-1">
                              <label className="text-[10px] font-semibold uppercase tracking-widest text-stone-500">{tr("Category")}</label>
                              <select
                                value={editType}
                                onChange={(e) => setEditType(e.target.value)}
                                className="rounded border border-stone-700/60 bg-stone-800/60 px-2 py-1 text-xs text-stone-100 focus:outline-none focus:border-amber-600/60"
                              >
                                {MANUAL_TYPES.map((t) => (
                                  <option key={t} value={t}>{tr(TYPE_LABEL[t] ?? t)}</option>
                                ))}
                              </select>
                            </div>
                            <div className="flex flex-col gap-1">
                              <label className="text-[10px] font-semibold uppercase tracking-widest text-stone-500">{tr("Date")}</label>
                              <HarptosDatePicker value={editDate} onChange={setEditDate} />
                            </div>
                          </div>
                          <textarea
                            value={editDesc}
                            onChange={(e) => setEditDesc(e.target.value)}
                            rows={2}
                            className="w-full rounded border border-stone-700/60 bg-stone-800/60 px-2 py-1 text-xs text-stone-100 focus:outline-none focus:border-amber-600/60 resize-none"
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={() => saveEdit(record.id)}
                              disabled={saving || !editDesc.trim()}
                              className="rounded bg-amber-700 px-2 py-1 text-xs font-semibold text-amber-100 hover:bg-amber-600 transition disabled:opacity-40"
                            >
                              {saving ? "…" : tr("Save")}
                            </button>
                            <button
                              onClick={() => setEditId(null)}
                              className="rounded border border-stone-700 px-2 py-1 text-xs text-stone-400 hover:text-stone-200 transition"
                            >
                              {tr("Cancel")}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="min-w-0 flex-1 break-words">
                          <p className="text-sm leading-snug text-stone-300">{tr.record(record.type, displayRecord(record), record.descriptionPl)}</p>
                          <div className="mt-1 flex gap-3 text-xs text-stone-600">
                            <span>{new Date(record.realTs).toLocaleString()}</span>
                          </div>
                        </div>
                      )}

                      {/* Edit / delete buttons */}
                      {editId !== record.id && (
                        <div className="flex shrink-0 flex-col gap-1">
                          <button
                            aria-label={tr("Edit")} onClick={() => startEdit(record)}
                            className="rounded p-1 text-stone-600 hover:text-amber-400 transition text-xs"
                            title={tr("Edit")}
                          >
                            ✎
                          </button>
                          <button
                            aria-label={tr("Delete")} onClick={() => deleteRecord(record.id)}
                            className="rounded p-1 text-stone-600 hover:text-red-400 transition text-xs"
                            title={tr("Delete")}
                          >
                            ✕
                          </button>
                        </div>
                      )}
                    </div>
                  ))}

                  {/* Collapse toggle */}
                  {hidden > 0 && !needle && !day && (
                    <button
                      onClick={() => toggleDate(date)}
                      className="w-full rounded-lg border border-stone-800/60 bg-stone-900/20 py-1.5 text-xs text-stone-500 hover:text-stone-300 hover:border-stone-700 transition"
                    >
                      {isExpanded ? tr("▴ Show less") : tr.format("▾ Show {0} more", hidden)}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
