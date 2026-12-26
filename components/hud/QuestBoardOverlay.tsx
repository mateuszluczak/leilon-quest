"use client";

import { useTranslation } from "@/lib/i18n";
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
  const tr = useTranslation();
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
    tr.quest(q.title).toLowerCase().includes(query) || tr.quest(q.description ?? "").toLowerCase().includes(query)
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
    <CivicModal navigation title={tr("Quest Board")} subtitle={tr("Missions & Undertakings of Leilon")} onClose={onClose}>
        <CivicFilters<Tab> subject={tr("quests")}
          options={TABS.map((option) => ({ ...option, count: loading ? undefined : groups[option.key].length }))}
          active={tab} onSelect={setTab}
          search={search} onSearch={setSearch} placeholder={tr("Search by title or description…")} />

        {!loading && visible.length > 0 && (
          <div className={styles.columns}><span>{tr("Quest & description")}</span><span>{tr("Status")}</span><span>{tr("Posted & deadline")}</span></div>
        )}
        <div className={styles.records}>
          {loading && (
            <p style={{ textAlign: "center", color: INK_MUTED, fontStyle: "italic", fontSize: "14px", marginTop: "40px" }}>
              {tr("Consulting the quest board…")}
            </p>
          )}

          {!loading && (visible.length === 0
            ? <p style={{ textAlign: "center", color: INK_MUTED, fontStyle: "italic", fontSize: "13px", marginTop: "40px" }}>
                {query ? tr("No matching quests.") : tr(empty[tab])}
              </p>
            : visible.map((q) => <QuestEntry key={q.id} quest={q} cityDate={cityDate} tab={tab} />)
          )}
        </div>
    </CivicModal>
  );
}

function QuestEntry({ quest, cityDate, tab }: { quest: Quest; cityDate: string; tab: Tab }) {
  const tr = useTranslation();
  const remaining = tab === "active" ? daysUntilExpiry(quest, cityDate) : null;
  const { icon: StatusIcon, label } = QUEST_STATUS[quest.status === "failed" ? "failed" : tab];
  const urgent = remaining !== null && remaining <= 3;
  const DeadlineIcon = urgent ? AlarmClock : Hourglass;

  return (
    <article className={styles.entry}>
      <div className={styles.main}>
        <span className={styles.icon}><StatusIcon size={17} aria-hidden /></span>
        <div>
          <h3>{tr.quest(quest.title)}</h3>
          {quest.description && <p className={styles.description}><QuestText text={quest.description} mentions={quest.mentions?.description} /></p>}
        </div>
      </div>
      <span className={styles.category}>{tr(label)}</span>
      <div className={styles.date}>
        <span className="sr-only">{tr("Posted")} </span>{formatHarptosDate(quest.dateAdded)}
        {remaining !== null && (
          <span className={urgent ? `${styles.deadline} ${styles.urgent}` : styles.deadline}>
            <DeadlineIcon size={14} aria-hidden />
            {remaining} {tr.noun(remaining, "day")} {tr("left")}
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
  const tr = useTranslation();
  const tab = questTab(quest, cityDate);
  const status = QUEST_STATUS[quest.status === "failed" ? "failed" : tab];
  const remaining = tab === "active" ? daysUntilExpiry(quest, cityDate) : null;
  return <CivicModal title={tr(status.label + " quest")} className="civic-notice-modal"
    closeLabel={tr("Close quest details")} onClose={onClose}
    subtitle={<>{tr("Posted")} {formatHarptosDate(quest.dateAdded)}{remaining !== null && tr.format(" · {0} day{1} left", remaining, remaining === 1 ? "" : "s")}</>}>
    <div className="civic-notice-body break-words">
      <h3 className="font-bold">{tr.quest(quest.title)}</h3>
      {quest.description && <p className="mt-2"><QuestText text={quest.description} mentions={quest.mentions?.description} /></p>}
    </div>
  </CivicModal>;
}
