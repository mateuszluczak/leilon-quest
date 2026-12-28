"use client";

import { useEffect, useState } from "react";
import { BookOpen, X } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { useCityUpdate } from "@/lib/sseClient";
import QuestText from "./QuestText";
import { QuestDetails } from "./QuestBoardOverlay";
import type { LinkedQuest, LinkedRecord } from "@/lib/quest-mentions";
import { TYPE_META, localizedRecord } from "./GazetteOverlay";
import styles from "./GazetteFeed.module.css";

const key = "leilon.gazette.dismissed";
function readDismissed(): number[] {
  try {
    const ids = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(ids) ? ids.filter(Number.isInteger) : [];
  } catch { return []; }
}

export default function GazetteFeed({ cityDate, onOpen }: { cityDate: string; onOpen: () => void }) {
  const tr = useTranslation();
  const [{ records, quests }, setEdition] = useState<{ records: LinkedRecord[]; quests: LinkedQuest[] }>({ records: [], quests: [] });
  const [quest, setQuest] = useState<LinkedQuest | null>(null);
  const [dismissed, setDismissed] = useState<number[]>([]);
  const [revision, refresh] = useState(0);
  useCityUpdate(() => refresh(n => n + 1));

  useEffect(() => {
    const sync = () => setDismissed(readDismissed());
    sync();
    function onStorage(event: StorageEvent) {
      if (event.key === key) sync();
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

  function dismiss(id: number) {
    const ids = [...new Set([...dismissed, ...readDismissed(), id])].slice(-Math.max(100, records.length));
    setDismissed(ids);
    try { localStorage.setItem(key, JSON.stringify(ids)); } catch { /* Session only. */ }
  }

  const hidden = new Set(dismissed);
  const visible = records.filter(record => !hidden.has(record.id));
  return <>
  {visible.length > 0 && <aside className={styles.feed} aria-label={tr("The Leilon Gazette")} aria-live="polite">
    <h3><button type="button" aria-haspopup="dialog" onClick={onOpen}>{tr("The Leilon Gazette")}
      <span className={styles.count}>({visible.length})<span className="sr-only">{tr.language === "pl" ? " do przeczytania" : " unread"}</span></span>
    </button></h3>
    <div className={styles.entries} onWheel={event => event.stopPropagation()}>
    {visible.map(record => {
      const Icon = TYPE_META[record.type]?.icon ?? BookOpen;
      const entry = localizedRecord(record, tr);
      return <div className={styles.row} key={record.id}>
        <Icon size={15} aria-hidden />
        <p title={entry.text}><QuestText {...entry} onQuest={id => setQuest(quests.find(q => q.id === id) ?? null)} /></p>
        <button type="button" className={styles.dismiss} onClick={() => dismiss(record.id)}
          aria-label={tr("Dismiss") + " — " + entry.text} title={tr("Dismiss")}>
          <X size={15} aria-hidden />
        </button>
      </div>;
    })}
    </div>
  </aside>}
  {quest && <QuestDetails quest={quest} cityDate={cityDate} onClose={() => setQuest(null)} />}
  </>;
}
