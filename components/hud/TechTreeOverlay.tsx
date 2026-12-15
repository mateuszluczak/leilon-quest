"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Coins, Feather, Fence, Hammer, Hourglass, Layers, LockKeyhole, ScrollText, Sparkles } from "lucide-react";
import { formatHarptosDate } from "@/lib/harptos";
import { GUILD_NAME, numerals } from "@/lib/guild";
import { techTree, type Branch } from "@/lib/tech-tree";
import type { CitySnapshot } from "@/lib/types";
import CivicFilters from "./CivicFilters";
import CivicModal from "./CivicModal";
import styles from "./TechTreeOverlay.module.css";

const filters = {
  All: () => true,
  Unbuilt: (b: Branch) => !b.concealed && !b.current && !b.finish,
  Upgrades: (b: Branch) => b.current > 0 && b.current < b.steps.length && !b.finish,
  Construction: (b: Branch) => !!b.finish,
  Completed: (b: Branch) => b.current > 0 && b.current >= b.steps.length,
};
type Filter = keyof typeof filters;

export default function TechTreeOverlay({ snapshot, onClose }: { snapshot: CitySnapshot; onClose: () => void }) {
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
  const branches = techTree(snapshot);
  const query = search.trim().toLowerCase();
  const matches = branches.filter(b => [b.name, b.quest, ...b.steps.flatMap(s => [s.feature, ...s.effects])]
    .some(text => text?.toLowerCase().includes(query)));
  const visible = matches.filter(filters[filter]);

  return <CivicModal navigation register="City planning" title={GUILD_NAME} onClose={onClose}
    subtitle="Select a level to see its cost and requirements.">
    <CivicFilters<Filter> subject="buildings" active={filter} onSelect={setFilter}
      options={(Object.keys(filters) as Filter[]).map(key => ({ key, label: key, count: matches.filter(filters[key]).length }))}
      search={search} onSearch={setSearch} placeholder="Search buildings, unlocks or resources…" />
    <div ref={tree} className={styles.tree} onScroll={() => setHint(null)}>
      {!visible.length && <p className={styles.empty}>No buildings match these filters.</p>}
      {visible.map(b => {
        const step = b.steps.find(s => selected === b.id + ":" + s.tier);
        const building = b.finish && step?.tier === b.current + 1;
        const status = b.concealed ? "Unknown" : b.finish ? "Under construction" : b.blueprint ? "Blueprint" :
          b.current ? "Level " + numerals[b.current] : "Ruined";
        const cost = step?.cost;
        return <article className={styles.branch} key={b.id}>
          <div className={styles.row}>
            <div className={styles.site}>
              {b.concealed ? <LockKeyhole /> : b.id === "palisade" ? <Fence /> :
                <span aria-hidden className={styles.sprite} style={{backgroundImage: `url(/sprites/buildings/${b.id}-${b.id === "barge_yard" ? "ruined" : "level_1"}.png)`}} />}
              <div><h3>{b.name}</h3><span>{status}</span>
                {b.quest && b.steps.length > b.current && <small><ScrollText size={12} /> {b.quest}</small>}
              </div>
            </div>
            <div className={styles.steps}>
              {!b.steps.length && <p>{b.concealed ? "Details have yet to be revealed." : "No upgrades available."}</p>}
              {b.steps.map(s => {
                const state = s.tier === b.current ? "Current" : s.tier < b.current ? "Built" :
                  s.tier === b.current + 1 && !s.requirement ? b.finish ? "Building" : "Next" : "Locked";
                const Icon = state === "Building" ? Hammer : state === "Locked" ? LockKeyhole : state === "Next" ? null : Check;
                const hintId = s.feature ? `unlock-${b.id}-${s.tier}` : undefined;
                return <button type="button" className={styles.node} key={s.tier} data-state={state}
                  title={s.requirement ?? undefined}
                  aria-describedby={hintId}
                  onFocus={event => {
                    if (hintId && event.currentTarget.matches(":focus-visible")) showHint(hintId, event.currentTarget);
                  }}
                  onBlur={() => setHint(null)}
                  aria-expanded={step === s} aria-label={`${b.name}, level ${numerals[s.tier]}, ${state}${s.feature ? ", unlocks " + s.feature : ""}`}
                  onClick={() => setSelected(step === s ? "" : b.id + ":" + s.tier)}>
                  <span className={styles.caption}><b>{numerals[s.tier]}</b>{Icon && <Icon size={12} />}{state}</span>
                  <span>{s.effects.filter(e => !e.startsWith("Wage ")).join(" · ") || (s.feature ? " " : "No additional effects")}</span>
                  {hintId && <strong title=""
                    onPointerEnter={event => {
                      if (event.pointerType !== "touch") showHint(hintId, event.currentTarget);
                    }}
                    onPointerLeave={() => setHint(null)}>
                    <Sparkles size={13} /><span className={styles.unlock}>Unlocks: {s.feature}</span>
                    <span id={hintId} role="tooltip" className={styles.hint}
                      hidden={hint?.id !== hintId} data-below={hint?.below}>{s.description}</span>
                  </strong>}
                </button>;
              })}
            </div>
          </div>
          {step && <section className={styles.details}>
            <h4>{b.name} · Level {numerals[step.tier]}</h4>
            <p>{[...step.effects, step.feature && `Unlocks: ${step.feature}`].filter(Boolean).join(" · ") || "No additional effects"}</p>
            {step.description && <p className={styles.explanation}>{step.description}</p>}
            {building && b.finish ? <p>Construction completes on {formatHarptosDate(b.finish)}.</p> :
              step.tier <= b.current ? <p>This level has already been built.</p> :
              cost && <>
                <div className={styles.cost}>
                  <span data-short={cost.gold > snapshot.city.gold}><Coins size={15} />{cost.gold} gold</span>
                  <span data-short={cost.materials > snapshot.city.materials}><Layers size={15} />{cost.materials} materials</span>
                  <span><Hourglass size={15} />{cost.days ? cost.days + (cost.days === 1 ? " day" : " days") : "Instant"}</span>
                  <small>For this step only · current builder discounts applied where eligible</small>
                </div>
                {step.requirement && <p>{step.requirement}</p>}
                {step.tier > b.current + 1 && <p>Requires Level {numerals[step.tier - 1]} first.</p>}
                {b.quest && <p>Quest required · {b.quest}</p>}
                {b.blueprint && <p>This blueprint is not yet available on the city map.</p>}
              </>}
          </section>}
        </article>;
      })}
      {filter === "All" && !query && <aside className={styles.invitation}>
        <Feather size={22} aria-hidden />
        <div>
          <h3>What would your party build in Leilon?</h3>
          <p>A temple to your patron deity? A second tavern by the docks? Bring your idea to the next session and tell us who would use it.</p>
        </div>
      </aside>}
    </div>
  </CivicModal>;
}
