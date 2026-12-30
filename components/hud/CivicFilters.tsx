import { useTranslation } from "@/lib/i18n";
import { ChevronDown, Search } from "lucide-react";
import CivicFilter from "./CivicFilter";
import styles from "./CivicFilters.module.css";

interface Props<K extends string> {
  subject: string;
  options: { key: K; label: string; count?: number }[];
  groups?: { label: string; keys: K[] }[];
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
  return (
    <div className={styles.toolbar}>
      <div className={styles.filters} data-grouped={groups ? true : undefined} role="group" aria-label={tr.format("Filter {0}", subject)}>
        {options.filter(option => !groups?.some(group => group.keys.includes(option.key))).map(({ key, label, count }) => (
          <CivicFilter key={key} active={active === key} onClick={() => onSelect(key)}>
            {tr(label)}
            <span className={styles.count}>{tr(count ?? "–")}</span>
          </CivicFilter>
        ))}
        {groups?.map(group => {
          const items = options.filter(option => group.keys.includes(option.key));
          const selected = items.find(option => option.key === active);
          return <label key={group.label} className={styles.picker} data-selected={!!selected}>
            {selected ? tr(selected.label) : group.label}
            {selected && <span className={styles.count}>{selected.count}</span>}
            <ChevronDown size={13}/>
            <select aria-label={group.label} value={selected?.key ?? ""} onChange={event => onSelect(event.target.value as K)}>
              <option value="" disabled>{group.label}</option>
              {items.map(item => <option key={item.key} value={item.key}>{tr(item.label)} ({item.count ?? "–"})</option>)}
            </select>
          </label>;
        })}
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
