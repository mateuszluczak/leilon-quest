"use client";

import { useTranslation } from "@/lib/i18n";
import { displayRecord } from "@/lib/resource-display";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { TrendingUp, Coins, Heart, Clock, Users, Scroll, Archive, User, PenLine, ChevronUp, ChevronDown, BookOpen, Network, GraduationCap, type LucideIcon } from "lucide-react";
import { useCityUpdate } from "@/lib/sseClient";
import styles from "./CivicEntries.module.css";
import CivicFilters from "./CivicFilters";
import CivicModal from "./CivicModal";
import type { LinkedRecord, LinkedQuest } from "@/lib/quest-mentions";
import QuestText from "./QuestText";
import { QuestDetails } from "./QuestBoardOverlay";
import { formatHarptosDate } from "@/lib/harptos";

export const TYPE_META: Record<string, { icon: LucideIcon; label: string }> = {
  upgrade:      { icon: TrendingUp, label: "Upgrade" },
  resource:     { icon: Coins, label: "Resource" },
  morale:       { icon: Heart, label: "Morale" },
  time_advance: { icon: Clock, label: "Morning report" },
  population:   { icon: Users, label: "Population" },
  event:        { icon: BookOpen, label: "Events" },
  quest:        { icon: Scroll, label: "Quest" },
  stash:        { icon: Archive, label: "Stash" },
  npc:          { icon: User, label: "NPC" },
  dm_note:      { icon: PenLine, label: "DM Note" },
  trait:        { icon: User, label: "Traits" },
  experience:   { icon: GraduationCap, label: "Experience" },
  relationships: { icon: Network, label: "Relationships" },
};

// Mentions are offsets in the original English record. Reposition each
// link after formatting so it still points at the same name or quest.
export function localizedRecord(record: LinkedRecord, tr: ReturnType<typeof useTranslation>) {
  const source = displayRecord(record);
  const text = tr.record(record.type, source, record.descriptionPl);
  if (source === text) return { text, mentions: record.mentions };
  let cursor = 0;
  const mentions = record.mentions.flatMap(mention => {
    const original = source.slice(mention.start, mention.end);
    const label = mention.kind === "quest" && record.type === "quest" ? tr.quest(original) : original;
    const start = text.indexOf(label, cursor);
    if (start < 0) return [];
    cursor = start + label.length;
    return [{ ...mention, start, end: cursor }];
  });
  return { text, mentions };
}

const ALL_FILTER = "all";

interface GazetteOverlayProps {
  cityDate: string;
  onClose: () => void;
}

export default function GazetteOverlay({ cityDate, onClose }: GazetteOverlayProps) {
  const tr = useTranslation();
  const [{ records, quests }, setGazette] = useState<{ records: LinkedRecord[]; quests: LinkedQuest[] }>({ records: [], quests: [] });
  const [questId, setQuestId] = useState<number | null>(null);
  const quest = quests.find(q => q.id === questId);
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(ALL_FILTER);
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set());

  function toggleDate(date: string) {
    setExpandedDates((prev) => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  }

  const COLLAPSE_THRESHOLD = 2;

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/records?links=1");
      const d = await r.json();
      setGazette(d);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useCityUpdate(load);

  const counts = new Map<string, number>();
  for (const record of records) counts.set(record.type, (counts.get(record.type) ?? 0) + 1);
  const active = counts.has(filter) ? filter : ALL_FILTER;
  const visible = records.filter((r) =>
    (active === ALL_FILTER || r.type === active) && (!query || localizedRecord(r, tr).text.toLowerCase().includes(query))
  );

  const list = useRef<HTMLDivElement>(null);
  // Group records by game date, preserving sort order
  const groups: { date: string; records: LinkedRecord[] }[] = [];
  for (const r of visible) {
    if (groups.length === 0 || groups[groups.length - 1].date !== r.gameDate) {
      groups.push({ date: r.gameDate, records: [r] });
    } else {
      groups[groups.length - 1].records.push(r);
    }
  }

  return (
    <>
    <CivicModal navigation title={tr("The Leilon Chronicle")} subtitle={tr("Chronicle of Events & Civic Records")} onClose={onClose}>
        <CivicFilters subject={tr("chronicle records")}
          options={[
            { key: ALL_FILTER, label: "All", count: loading ? undefined : records.length },
            ...Array.from(counts, ([key, count]) => ({ key, label: TYPE_META[key]?.label ?? key, count })),
          ]}
          active={active} onSelect={setFilter}
          search={search} onSearch={setSearch} placeholder={tr("Search records…")} />

        {!loading && visible.length > 0 && (
          <div className={`${styles.columns} ${styles.gazette}`}><span>{tr("Record")}</span><span>{tr("Category")}</span></div>
        )}
        <div className={styles.timeline}>
        <div ref={list} className={`${styles.records} ${styles.chronicle}`}>
          {loading && (
            <p style={{ textAlign: "center", color: "#6b5035", fontStyle: "italic", fontSize: "14px", marginTop: "40px" }}>
              {tr("Consulting the archives…")}
            </p>
          )}

          {!loading && visible.length === 0 && (
            <p style={{ textAlign: "center", color: "#6b5035", fontStyle: "italic", fontSize: "14px", marginTop: "40px" }}>
              {tr("No records to show.")}
            </p>
          )}

          {!loading && visible.length > 0 && (() => {
            return (
              <div>
                {groups.map((group) => {
                  const isExpanded = expandedDates.has(group.date);
                  const hidden = group.records.length - COLLAPSE_THRESHOLD;
                  const shown = isExpanded ? group.records : group.records.slice(0, COLLAPSE_THRESHOLD);

                  return (
                    <div key={group.date} data-day={group.date} className={styles.gazette}>
                      <h3 className={styles.day}>{formatHarptosDate(group.date)}</h3>
                      {shown.map((r) => {
                        const { icon: Icon, label } = TYPE_META[r.type] ?? { icon: BookOpen, label: r.type };
                        return (
                          <article key={r.id} className={styles.entry}>
                            <div className={styles.main}>
                              <span className={styles.icon}><Icon size={17} aria-hidden /></span>
                              <p><QuestText {...localizedRecord(r, tr)} onQuest={setQuestId} /></p>
                            </div>
                            <span className={styles.category}>{tr(label)}</span>
                          </article>
                        );
                      })}
                      {hidden > 0 && (
                        <button className={styles.toggle} aria-expanded={isExpanded} onClick={() => toggleDate(group.date)}>
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          {isExpanded ? tr("Show less") : tr.format("Show {0} more", hidden)}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>

        {!loading && groups.length>1 && <DateRail list={list} dates={groups.map(g=>g.date)} />}
        </div>
    </CivicModal>
    {quest && <QuestDetails quest={quest} cityDate={cityDate} onClose={() => setQuestId(null)} />}
    </>
  );
}

function DateRail({list,dates}:{list:RefObject<HTMLDivElement|null>; dates:string[]}) {
  const tr = useTranslation();
  const [current,setCurrent] = useState(0);
  const [hint,setHint] = useState<number>();
  const offsets = useRef<number[]>([]);
  const key = dates.join(",");
  useEffect(()=>{
    const scroll = list.current;
    if (!scroll) return;
    const groups = Array.from(scroll.querySelectorAll<HTMLElement>("[data-day]"));
    const sync = ()=>{
      let index=0;
      while (index+1<offsets.current.length && offsets.current[index+1]<=scroll.scrollTop+2) index++;
      if (scroll.scrollTop>0 && scroll.scrollTop+scroll.clientHeight>=scroll.scrollHeight-1) index=groups.length-1;
      setCurrent(index);
    };
    const measure = ()=>{
      scroll.style.setProperty("--day-height",scroll.clientHeight+"px");
      offsets.current = groups.map(el=>el.offsetTop);
      sync();
    };
    const resize = new ResizeObserver(measure);
    resize.observe(scroll);
    groups.forEach(group=>resize.observe(group));
    scroll.addEventListener("scroll",sync,{passive:true});
    measure();
    return ()=>{resize.disconnect();scroll.removeEventListener("scroll",sync);};
  },[key,list]);
  const jump = (index:number)=>{
    const top=offsets.current[index];
    if (top!==undefined) list.current?.scrollTo({top});
  };
  const drag = (e:React.PointerEvent<HTMLElement>)=>{
    const rect=e.currentTarget.getBoundingClientRect();
    const index=Math.max(0,Math.min(dates.length-1,Math.floor((e.clientY-rect.top)/rect.height*dates.length)));
    setHint(index);
    if(e.currentTarget.hasPointerCapture(e.pointerId)) jump(index);
  };
  return <nav className={styles.rail} aria-label={tr.language==="pl"?"Przejdź do daty":"Jump to date"}
    onPointerDown={e=>{if(e.button===0){e.currentTarget.setPointerCapture(e.pointerId);drag(e);}}}
    onPointerMove={drag} onPointerLeave={()=>setHint(undefined)} onLostPointerCapture={()=>setHint(undefined)}>
    {dates.map((date,i)=><button type="button" key={date} aria-label={formatHarptosDate(date)}
      aria-current={current===i?"date":undefined} data-highlight={hint===i}
      onFocus={()=>setHint(i)} onBlur={()=>setHint(undefined)}
      onClick={()=>jump(i)} />)}
    {hint!==undefined && dates[hint] && <span style={{top:(hint+.5)/dates.length*100+"%"}}>{formatHarptosDate(dates[hint])}</span>}
  </nav>;
}
