import { useTranslation } from "@/lib/i18n";
import { useId, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import CivicFilter from "./CivicFilter";
import styles from "./CivicFilters.module.css";

interface Props<K extends string> {
  subject: string;
  options: { key: K; label: string; count?: number }[];
  groups?: { label: string; keys: K[]; resetKey: K }[];
  active: K;
  onSelect: (key: K) => void;
  search: string;
  onSearch: (value: string) => void;
  placeholder: string;
  searchAction?: React.ReactNode;
}

export default function CivicFilters<K extends string>({
  subject, options, groups, active, onSelect, search, onSearch, placeholder, searchAction,
}: Props<K>) {
  const tr = useTranslation();
  const panelId = useId();
  const trigger = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState<{ index: number; right: number } | null>(null);
  const group = open && groups?.[open.index];
  function closePicker() {
    setOpen(null);
    trigger.current?.focus({ preventScroll: true });
  }
  return (
    <div className={styles.toolbar}>
      <div className={styles.anchor}
        onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(null);
        }}
        onKeyDown={event => {
          if (open && event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            closePicker();
          }
        }}>
      <div className={styles.filters} onScroll={() => setOpen(null)} data-grouped={groups ? true : undefined} role="group" aria-label={tr.format("Filter {0}", subject)}>
        {options.filter(option => !groups?.some(group => group.keys.includes(option.key))).map(({ key, label, count }) => (
          <CivicFilter key={key} active={active === key} onClick={() => { setOpen(null); onSelect(key); }}>
            {tr(label)}
            <span className={styles.count}>{tr(count ?? "–")}</span>
          </CivicFilter>
        ))}
        {groups?.map((item, index) => {
          const selected = options.find(option => item.keys.includes(option.key) && option.key === active);
          const expanded = open?.index === index;
          return <button type="button" key={item.label} className={styles.picker}
            aria-label={selected ? item.label + " · " + tr(selected.label) : item.label}
            aria-expanded={expanded} aria-controls={expanded ? panelId : undefined}
            data-selected={!!selected}
            onClick={event => {
              const button = event.currentTarget;
              trigger.current = button;
              button.focus({ preventScroll: true });
              const row = button.parentElement!.getBoundingClientRect();
              setOpen(expanded ? null : { index, right: Math.max(0, row.right - button.getBoundingClientRect().right) });
            }}>
            {selected ? tr(selected.label) : item.label}
            {selected && <span className={styles.count}>{selected.count}</span>}
            <ChevronDown size={13}/>
          </button>;
        })}
      </div>
      {open && group && (
        <div id={panelId} className={styles.panel} role="group" aria-label={group.label}
          style={{ "--offset": open.right + "px" } as React.CSSProperties}
          onMouseDown={event => event.preventDefault()}>
          {[{key: group.resetKey, label: tr.language === "pl" ? "Bez filtra" : "No filter", count: undefined},
            ...options.filter(option => group.keys.includes(option.key))].map(item => (
            <button type="button" key={item.key} aria-pressed={item.key === active}
              onClick={() => { onSelect(item.key); closePicker(); }}>
              <Check size={14} aria-hidden />
              {tr(item.label)}
              <span className={styles.count}>{item.count}</span>
            </button>
          ))}
        </div>
      )}
      </div>
      <div className={styles.searchRow}>
      <label className={styles.search}>
        <Search size={14} aria-hidden />
        <input type="search" aria-label={tr.format("Search {0}", subject)} placeholder={tr(placeholder)}
          value={search} onChange={(event) => onSearch(event.target.value)} />
      </label>
      {searchAction}
      </div>
    </div>
  );
}
