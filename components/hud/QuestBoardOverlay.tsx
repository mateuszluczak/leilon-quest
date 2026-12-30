"use client";

import { useTranslation } from "@/lib/i18n";
import { QuestDescription } from "@/components/hud/QuestText";
import type { LinkedQuest as Quest } from "@/lib/quest-mentions";
import { useCallback, useEffect, useState } from "react";
import { CircleCheck, CircleX, Clock, Crosshair, Gift, CalendarDays, ChevronRight, Hourglass } from "lucide-react";
import styles from "./QuestLog.module.css";
import { useIsMobile } from "@/lib/useMediaQuery";
import { localQuestText } from "@/lib/quest-fields";
import { useCityUpdate } from "@/lib/sseClient";
import CivicFilters from "./CivicFilters";
import CivicModal from "./CivicModal";
import { addDays, formatHarptosDate } from "@/lib/harptos";

const QUEST_STATUS = {
  active: { icon: null, label: "Active" },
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
  const mobile = useIsMobile();
  const [selected, select] = useState<number | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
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
  const visible = groups[tab].filter(q => [
    tr.quest(q.title), tr.questDescription(q), localQuestText(q,"objective",tr.language==="pl"),
    localQuestText(q,"reward",tr.language==="pl"),
  ].some(text=>text.toLowerCase().includes(query)));
  const selectedQuest = visible.find(q=>q.id===selected);
  const current = selectedQuest ?? visible[0];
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
    <CivicModal navigation className="civic-ledger" title={tr("Quest Log")} subtitle={tr("Missions & Undertakings of Leilon")} onClose={onClose}>
      <CivicFilters<Tab> subject={tr("quests")}
        options={TABS.map(option => ({...option, count: loading ? undefined : groups[option.key].length}))}
        active={tab} onSelect={key=>{setTab(key);select(null);setMobileOpen(false);}}
        search={search} onSearch={setSearch} placeholder={tr("Search quests, objectives and rewards…")} />
      {!current ? <p className={styles.empty}>
        {tr(loading ? "Opening the quest log…" : query ? "No matching quests." : empty[tab])}
      </p> : <div className={styles.book}>
        <nav className={styles.index} aria-label={tr("Quests")} key={tab}>
          {visible.map(q=>{
            const days = tab==="active" ? daysUntilExpiry(q,cityDate) : null;
            return <button key={q.id} type="button" className={styles.item}
              aria-current={!mobile && current.id===q.id ? "true" : undefined}
              onClick={()=>{select(q.id);setMobileOpen(mobile);}}>
              <span><strong>{tr.quest(q.title)}</strong>
                <small className={days!==null && days<=3 ? styles.urgent : undefined}>
                  {days===null ? formatHarptosDate(q.dateAdded) : tr.format("{0} day{1} left", days, days===1?"":"s")}
                </small>
              </span>
              {q.expiresAfterDays != null && <TimeLimit days={days} />}
              <ChevronRight size={14} aria-hidden />
            </button>;
          })}
        </nav>
        {!mobile && <JournalPage key={current.id} quest={current} cityDate={cityDate} />}
        {mobile && mobileOpen && selectedQuest && <QuestDetails quest={selectedQuest} cityDate={cityDate} onClose={()=>setMobileOpen(false)} />}
      </div>}
    </CivicModal>
  );
}

function questTab(quest: Quest, cityDate: string): Tab {
  if (quest.status === "completed") return "completed";
  const remaining = daysUntilExpiry(quest, cityDate);
  return quest.status === "failed" || (remaining !== null && remaining <= 0) ? "expired" : "active";
}

function TimeLimit({days}: {days:number | null}) {
  const tr = useTranslation();
  const label = tr("Time-limited quest");
  return <span className={styles.hourglass} data-urgent={days !== null && days <= 3}
    title={label} role="img" aria-label={label}>
    <Hourglass size={18} strokeWidth={2.3} aria-hidden />
  </span>;
}

function JournalPage({quest, cityDate}: {quest:Quest;cityDate:string}) {
  const tr = useTranslation();
  const tab = questTab(quest, cityDate);
  const status = QUEST_STATUS[quest.status === "failed" ? "failed" : tab];
  const remaining = tab === "active" ? daysUntilExpiry(quest, cityDate) : null;
  const objective = localQuestText(quest,"objective",tr.language==="pl");
  const reward = localQuestText(quest,"reward",tr.language==="pl");
  return <article className={styles.page} tabIndex={0} aria-label={tr.quest(quest.title)}>
    <div className={styles.kicker}>{status.icon && <status.icon size={16} aria-hidden />}{tr(status.label+" quest")}</div>
    <h3>{quest.expiresAfterDays != null && <TimeLimit days={remaining} />}<span>{tr.quest(quest.title)}</span></h3>
    <div className={styles.dates}>
      <span><CalendarDays size={14} />{tr("Posted")} {formatHarptosDate(quest.dateAdded)}</span>
      {quest.expiresAfterDays != null && <span className={remaining!==null && remaining<=3 ? styles.urgent : undefined}>
        {tr("Deadline")} {formatHarptosDate(addDays(quest.dateAdded,quest.expiresAfterDays))}
        {remaining!==null && tr.format(" · {0} day{1} left", remaining, remaining===1?"":"s")}
      </span>}
    </div>
    {(quest.description || quest.descriptionPl) && <p className={styles.story}><QuestDescription quest={quest} /></p>}
    {objective && <section className={styles.objective}>
      <h4><Crosshair size={16} />{tr("Objective")}</h4>
      <p>{objective}</p>
    </section>}
    <section className={styles.reward}>
      <h4><Gift size={16} />{tr("Reward")}</h4>
      <p>{reward || tr("No reward specified.")}</p>
    </section>
  </article>;
}

export function QuestDetails({ quest, cityDate, onClose }: QuestBoardOverlayProps & { quest: Quest }) {
  const tr = useTranslation();
  return <CivicModal title={tr("Quest Log")} className={styles.detail}
    closeLabel={tr("Close quest details")} onClose={onClose}>
    <JournalPage quest={quest} cityDate={cityDate} />
  </CivicModal>;
}
