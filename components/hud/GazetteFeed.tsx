"use client";

import { useEffect, useState } from "react";
import { BookOpen, ChevronDown, ScrollText } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { useCityUpdate } from "@/lib/sseClient";
import QuestText from "./QuestText";
import { QuestDetails } from "./QuestBoardOverlay";
import type { LinkedQuest, LinkedRecord } from "@/lib/quest-mentions";
import { TYPE_META, localizedRecord } from "./GazetteOverlay";
import styles from "./GazetteFeed.module.css";

const readKey = "leilon.gazette.lastReadId";
const key = "leilon.gazette.minimized";

export default function GazetteFeed({ cityDate, onOpen }: { cityDate: string; onOpen: () => void }) {
  const tr = useTranslation();
  const [{ records, quests }, setEdition] = useState<{ records: LinkedRecord[]; quests: LinkedQuest[] }>({ records: [], quests: [] });
  const [quest, setQuest] = useState<LinkedQuest | null>(null);
  const [minimized, setMinimized] = useState(false);
  const [lastRead, setLastRead] = useState(0);
  const [revision, refresh] = useState(0);
  useCityUpdate(() => refresh(n => n + 1));

  useEffect(() => {
    function syncRead(value: string | null) {
      const id = Number(value);
      if (Number.isSafeInteger(id)) setLastRead(previous => Math.max(previous, id));
    }
    try {
      setMinimized(localStorage.getItem(key) === "1");
      syncRead(localStorage.getItem(readKey));
    } catch { /* Storage disabled. */ }
    function onStorage(event: StorageEvent) {
      if (event.key === readKey) syncRead(event.newValue);
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const response = await fetch("/api/records?latest=1&links=1", { signal: controller.signal });
      if (!response.ok) return;
      const data = await response.json();
      if (!controller.signal.aborted && Array.isArray(data.records)) setEdition(data);
    }
    void load().catch(() => { /* Keep the last edition until the next city update. */ });
    return () => controller.abort();
  }, [revision]);

  const newest = records.reduce((id, record) => Math.max(id, record.id), 0);
  const unread = minimized ? records.filter(record => record.id > lastRead).length : 0;
  useEffect(() => {
    if (minimized || newest <= lastRead) return;
    setLastRead(newest);
    try { localStorage.setItem(readKey, String(newest)); } catch { /* Session only. */ }
  }, [minimized, newest, lastRead]);

  function toggle() {
    setMinimized(!minimized);
    try { localStorage.setItem(key, minimized ? "0" : "1"); } catch { /* Session only. */ }
  }

  const empty = records.length === 0;
  const compact = minimized || empty;
  const label = empty ? tr("The Leilon Chronicle") : minimized ? tr("Expand Chronicle") : tr("Minimize Chronicle");
  return <>
  <aside className={compact ? styles.mini : styles.feed} aria-label={tr("The Leilon Chronicle")} aria-live="polite">
    <button type="button" onClick={empty ? onOpen : toggle} title={label} aria-expanded={empty ? undefined : !minimized} aria-haspopup={empty ? "dialog" : undefined}
      aria-label={unread ? label + " (" + unread + ")" : label}
      className={`${styles.toggle} grid size-8 cursor-pointer place-items-center rounded border border-stone-700/60 bg-stone-950/85 text-stone-300 transition hover:bg-stone-800 hover:text-white`}>
      {compact ? <><ScrollText size={17} aria-hidden />{unread > 0 && <span className={styles.badge}>{unread}</span>}</> : <ChevronDown size={18} aria-hidden />}
    </button>
    <div hidden={compact}>
    <h3><button type="button" aria-haspopup="dialog" onClick={onOpen}>{tr("The Leilon Chronicle")}
    </button></h3>
    <div className={styles.entries} onWheel={event => event.stopPropagation()}>
    {records.map(record => {
      const Icon = TYPE_META[record.type]?.icon ?? BookOpen;
      const entry = localizedRecord(record, tr);
      return <div className={styles.row} key={record.id}>
        <Icon size={15} aria-hidden />
        <p title={entry.text}><QuestText {...entry} onQuest={id => setQuest(quests.find(q => q.id === id) ?? null)} /></p>
      </div>;
    })}
    </div>
    </div>
  </aside>
  {quest && <QuestDetails quest={quest} cityDate={cityDate} onClose={() => setQuest(null)} />}
  </>;
}
