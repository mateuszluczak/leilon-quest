"use client";

import QuestText from "@/components/hud/QuestText";
import type { LinkedQuest as Quest } from "@/lib/quest-mentions";
import { useCallback, useEffect, useState } from "react";
import { ScrollText, CircleCheck, CircleX, Clock, Hourglass, AlarmClock } from "lucide-react";
import styles from "./CivicEntries.module.css";
import { useCityUpdate } from "@/lib/sseClient";
import CivicFilters from "./CivicFilters";
import CivicModal from "./CivicModal";
import { formatHarptosDate } from "@/lib/harptos";

const INK_MUTED = "#6b5035";

const QUEST_STATUS = {
  active: { icon: ScrollText, label: "Active" },
  completed: { icon: CircleCheck, label: "Completed" },
  failed: { icon: CircleX, label: "Failed" },
  expired: { icon: Clock, label: "Expired" },
};

type Tab = "active" | "completed" | "expired";

/** Days remaining until a quest expires. Null if no expiry set. */
function daysUntilExpiry(quest: Quest, cityDate: string): number | null {
  if (quest.expiresAfterDays == null) return null;
  const posted = new Date(quest.dateAdded).getTime();
  const current = new Date(cityDate).getTime();
  const elapsed = Math.floor((current - posted) / 86400000);
  return quest.expiresAfterDays - elapsed;
}

interface QuestBoardOverlayProps {
  cityDate: string;
  onClose: () => void;
}

export default function QuestBoardOverlay({ cityDate, onClose }: QuestBoardOverlayProps) {
  const [quests, setQuests] = useState<Quest[]>([]);
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("active");

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/quests");
      const d = await r.json();
      setQuests(d.quests);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useCityUpdate(load);



  // Partition quests: expired = active with past deadline; failed treated as expired
  const groups: Record<Tab, Quest[]> = { active: [], completed: [], expired: [] };
  for (const quest of quests) groups[questTab(quest, cityDate)].push(quest);
  const visible = groups[tab].filter((q) =>
    q.title.toLowerCase().includes(query) || q.description?.toLowerCase().includes(query)
  );
  const empty = {
    active: "No active quests posted.",
    completed: "No completed quests yet.",
    expired: "No expired or failed quests.",
  };

  const TABS: { key: Tab; label: string }[] = [
    { key: "active",    label: "Active"    },
    { key: "completed", label: "Completed" },
    { key: "expired",   label: "Expired"   },
  ];

  return (
    <CivicModal navigation title="Quest Board" subtitle="Missions & Undertakings of Leilon" register="Adventurers’ ledger" onClose={onClose}>
        <CivicFilters<Tab> subject="quests"
          options={TABS.map((option) => ({ ...option, count: loading ? undefined : groups[option.key].length }))}
          active={tab} onSelect={setTab}
          search={search} onSearch={setSearch} placeholder="Search by title or description…" />

        {!loading && visible.length > 0 && (
          <div className={styles.columns}><span>Quest & description</span><span>Status</span><span>Posted & deadline</span></div>
        )}
        <div className={styles.records}>
          {loading && (
            <p style={{ textAlign: "center", color: INK_MUTED, fontStyle: "italic", fontSize: "14px", marginTop: "40px" }}>
              Consulting the quest board…
            </p>
          )}

          {!loading && (visible.length === 0
            ? <p style={{ textAlign: "center", color: INK_MUTED, fontStyle: "italic", fontSize: "13px", marginTop: "40px" }}>
                {query ? "No matching quests." : empty[tab]}
              </p>
            : visible.map((q) => <QuestEntry key={q.id} quest={q} cityDate={cityDate} tab={tab} />)
          )}
        </div>
    </CivicModal>
  );
}

function QuestEntry({ quest, cityDate, tab }: { quest: Quest; cityDate: string; tab: Tab }) {
  const remaining = tab === "active" ? daysUntilExpiry(quest, cityDate) : null;
  const { icon: StatusIcon, label } = QUEST_STATUS[quest.status === "failed" ? "failed" : tab];
  const urgent = remaining !== null && remaining <= 3;
  const DeadlineIcon = urgent ? AlarmClock : Hourglass;

  return (
    <article className={styles.entry}>
      <div className={styles.main}>
        <span className={styles.icon}><StatusIcon size={17} aria-hidden /></span>
        <div>
          <h3><QuestText text={quest.title} mentions={quest.mentions?.title} /></h3>
          {quest.description && <p className={styles.description}><QuestText text={quest.description} mentions={quest.mentions?.description} /></p>}
        </div>
      </div>
      <span className={styles.category}>{label}</span>
      <div className={styles.date}>
        <span className="sr-only">Posted </span>{formatHarptosDate(quest.dateAdded)}
        {remaining !== null && (
          <span className={urgent ? `${styles.deadline} ${styles.urgent}` : styles.deadline}>
            <DeadlineIcon size={14} aria-hidden />
            {remaining} day{remaining !== 1 ? "s" : ""} left
          </span>
        )}
      </div>
    </article>
  );
}

function questTab(quest: Quest, cityDate: string): Tab {
  if (quest.status === "completed") return "completed";
  const remaining = daysUntilExpiry(quest, cityDate);
  return quest.status === "failed" || (remaining !== null && remaining <= 0) ? "expired" : "active";
}

export function QuestDetails({ quest, cityDate, onClose }: QuestBoardOverlayProps & { quest: Quest }) {
  const tab = questTab(quest, cityDate);
  const status = QUEST_STATUS[quest.status === "failed" ? "failed" : tab];
  const remaining = tab === "active" ? daysUntilExpiry(quest, cityDate) : null;
  return <CivicModal title={status.label + " quest"} register="Quest Board" className="civic-notice-modal"
    closeLabel="Close quest details" onClose={onClose}
    subtitle={<>Posted {formatHarptosDate(quest.dateAdded)}{remaining !== null && ` · ${remaining} day${remaining === 1 ? "" : "s"} left`}</>}>
    <div className="civic-notice-body break-words">
      <h3 className="font-bold"><QuestText text={quest.title} mentions={quest.mentions?.title} /></h3>
      {quest.description && <p className="mt-2"><QuestText text={quest.description} mentions={quest.mentions?.description} /></p>}
    </div>
  </CivicModal>;
}
