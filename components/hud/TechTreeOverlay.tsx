"use client";

import { GoldIcon, MaterialsIcon, DaysIcon, CrewIcon } from "@/components/hud/CityIcons";
import { buildingCrew } from "@/lib/plots";
import { useTranslation } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";
import { awaitsPlacement } from "@/lib/city-grid";
import { Crosshair, Check, Feather, Hammer, LockKeyhole, Swords, Sparkles } from "lucide-react";
import { formatHarptosDate } from "@/lib/harptos";
import { GUILD_NAME, numerals } from "@/lib/guild";
import { techTree, type Branch } from "@/lib/tech-tree";
import type { CitySnapshot } from "@/lib/types";
import { QuestDetails } from "./QuestBoardOverlay";
import CivicFilters from "./CivicFilters";
import CivicModal from "./CivicModal";
import styles from "./TechTreeOverlay.module.css";

const filters = {
  All: () => true,
  Unbuilt: (b: Branch) => !b.concealed && !b.current && !b.finish,
  Upgrades: (b: Branch) => b.current > 0 && b.current < b.steps.length && !b.finish,
  "Under construction": (b: Branch) => !!b.finish,
  Completed: (b: Branch) => b.current > 0 && b.current >= b.steps.length,
};
type Filter = keyof typeof filters;

export default function TechTreeOverlay({ snapshot, onClose, onLocate }: { onLocate?: (id: string) => void; snapshot: CitySnapshot; onClose: () => void }) {
  const tr = useTranslation();
  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("");
  const tree = useRef<HTMLDivElement>(null);
  const [hint, setHint] = useState<{ id: string; below: boolean } | null>(null);
  function showHint(id: string, anchor: HTMLElement) {
    const bounds = tree.current?.getBoundingClientRect();
    if (!bounds) return;
    const rect = anchor.getBoundingClientRect();
    setHint({ id, below: rect.top - bounds.top < bounds.bottom - rect.bottom });
  }
  useEffect(() => {
    if (!hint) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setHint(null);
    }
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [hint]);
  const [questId,setQuestId]=useState<number|null>(null);
  const quest=snapshot.buildings.find(b=>b.upgradeQuest?.id===questId)?.upgradeQuest;
  const branches = techTree(snapshot);
  const query = search.trim().toLowerCase();
  const matches = branches.filter(b => [b.name, b.quest, ...b.steps.flatMap(s => [s.feature, ...s.effects])]
    .some(text => tr(text)?.toLowerCase().includes(query)));
  const visible = matches.filter(filters[filter]);

  return <CivicModal navigation title={tr(GUILD_NAME)} onClose={onClose}
    subtitle={tr("Strategic Buildings & Upgrades")}>
    <CivicFilters<Filter> subject={tr("buildings")} active={filter} onSelect={setFilter}
      options={(Object.keys(filters) as Filter[]).map(key => ({ key, label: key, count: matches.filter(filters[key]).length }))}
      search={search} onSearch={setSearch} placeholder={tr("Search strategic buildings, unlocks or resources…")} />
    <div ref={tree} className={styles.tree} onScroll={() => setHint(null)}>
      {!visible.length && <p className={styles.empty}>{tr("No buildings match these filters.")}</p>}
      {visible.map(b => {
        const step = b.steps.find(s => selected === b.id + ":" + s.tier);
        const building = b.finish && step?.tier === b.current + 1;
        const status = b.concealed ? "Unknown" : b.finish ? "Under construction" : b.blueprint ? "Blueprint" :
          b.current ? "Level " + numerals[b.current] : "Ruined";
        const site = snapshot.buildings.find(site => site.id === b.id);
        const canLocate = !b.concealed && !snapshot.mapSettings.hiddenBuildings.includes(b.id)
          && (b.id === "palisade" || (site && site.spriteSize > 0 && !awaitsPlacement(site)));
        const cost = step?.cost;
        const blocker = b.quest && snapshot.buildings.find(site=>site.id===b.id)?.upgradeQuest;
        const questLink = b.quest && (blocker && !blocker.draft
          ? <button type="button" className={styles.questLink} aria-haspopup="dialog"
              onClick={()=>setQuestId(blocker.id)}><Swords size={14} aria-hidden />{tr.quest(b.quest)}</button>
          : <span><Swords size={14} aria-hidden /> {tr.quest(b.quest)}</span>);
        return <article className={styles.branch} key={b.id}>
          <div className={styles.row}>
            <div className={styles.site}>
              <div className={styles.thumbnail}>
                {b.concealed ? <LockKeyhole /> :
                  <span aria-hidden className={styles.sprite} style={{backgroundImage: b.id === "palisade" ? "url(/sprites/palisade-thumbnail.png)" : `url(/sprites/buildings/${b.id}-${b.id === "barge_yard" ? "ruined" : "level_1"}.png)`}} />}
                {onLocate && canLocate && <button type="button" className={styles.locate}
                  title={tr("Show on map")} aria-label={tr("Show on map") + " · " + tr(b.name)}
                  onClick={() => onLocate(b.id)}><Crosshair size={14}/></button>}
              </div>
              <div><h3>{tr(b.name)}</h3><span>{tr(status)}</span>
                {b.quest && b.steps.length > b.current && <small>{questLink}</small>}
              </div>
            </div>
            <div className={styles.steps}>
              {!b.steps.length && <p>{b.concealed ? tr("Details have yet to be revealed.") : tr("No upgrades available.")}</p>}
              {b.steps.map(s => {
                const state = s.tier === b.current ? "Current" : s.tier < b.current ? "Built" :
                  s.tier === b.current + 1 && !s.requirement ? b.finish ? "Building" : "Next" : "Locked";
                const Icon = state === "Building" ? Hammer : state === "Locked" ? LockKeyhole : state === "Next" ? null : Check;
                const hintId = s.feature ? `unlock-${b.id}-${s.tier}` : undefined;
                return <button type="button" className={styles.node} key={s.tier} data-state={state}
                  title={tr(s.requirement ?? undefined)}
                  aria-describedby={hintId}
                  onFocus={event => {
                    if (hintId && event.currentTarget.matches(":focus-visible")) showHint(hintId, event.currentTarget);
                  }}
                  onBlur={() => setHint(null)}
                  aria-expanded={step === s} aria-label={tr.format("{0}, level {1}, {2}{3}", tr(b.name), numerals[s.tier], tr(state), s.feature ? tr(", unlocks") + " " + tr(s.feature) : "")}
                  onClick={() => setSelected(step === s ? "" : b.id + ":" + s.tier)}>
                  <span className={styles.caption}><b>{numerals[s.tier]}</b>{Icon && <Icon size={12} />}{tr(state)}</span>
                  <span>{tr(s.effects.filter(e => !e.startsWith("Wage ")).map(tr).join(" · ") || (s.feature ? " " : "No additional effects"))}</span>
                  {hintId && <strong title=""
                    onPointerEnter={event => {
                      if (event.pointerType !== "touch") showHint(hintId, event.currentTarget);
                    }}
                    onPointerLeave={() => setHint(null)}>
                    <Sparkles size={13} /><span className={styles.unlock}>{tr("Unlocks:")} {tr(s.feature)}</span>
                    <span id={hintId} role="tooltip" className={styles.hint}
                      hidden={hint?.id !== hintId} data-below={hint?.below}>{tr(s.description)}</span>
                  </strong>}
                </button>;
              })}
            </div>
          </div>
          {step && <section className={styles.details}>
            <h4>{tr(b.name)} {tr("· Level")} {numerals[step.tier]}</h4>
            <p>{tr([...step.effects, step.feature && `Unlocks: ${step.feature}`].filter(Boolean).map(tr).join(" · ") || "No additional effects")}</p>
            {step.description && <p className={styles.explanation}>{tr(step.description)}</p>}
            {building && b.finish ? <p>{tr("Construction completes on")} {formatHarptosDate(b.finish)}.</p> :
              step.tier <= b.current ? <p>{tr("This level has already been built.")}</p> :
              cost && <>
                <div className={styles.cost}>
                  <span data-short={cost.gold > snapshot.city.gold}><GoldIcon/>{cost.gold} {tr("gold")}</span>
                  <span data-short={cost.materials > snapshot.city.materials}><MaterialsIcon/>{cost.materials} {tr("materials")}</span>
                  <span><DaysIcon/>{cost.days ? cost.days + " " + tr.noun(cost.days, "day") : tr("Instant")}</span>
                  <span><CrewIcon/>{buildingCrew(b.id,step.tier)} {tr("Required builders")}</span>
                </div>
                {step.requirement && <p>{tr(step.requirement)}</p>}
                {step.tier > b.current + 1 && <p>{tr("Requires Level")} {numerals[step.tier - 1]} {tr("first.")}</p>}
                {b.quest && <p>{tr("Quest required ·")} {questLink}</p>}
                {b.blueprint && <p>{tr("This blueprint is not yet available on the city map.")}</p>}
              </>}
          </section>}
        </article>;
      })}
      {filter === "All" && !query && <aside className={styles.invitation}>
        <Feather size={22} aria-hidden />
        <div>
          <h3>{tr("What would your party build in Leilon?")}</h3>
          <p>{tr("A temple to your patron deity? A second tavern by the docks? Bring your idea to the next session and tell us who would use it.")}</p>
        </div>
      </aside>}
    </div>
    {quest && !quest.draft && <QuestDetails quest={quest} cityDate={snapshot.city.currentDate} onClose={()=>setQuestId(null)} />}
  </CivicModal>;
}
