import { Search } from "lucide-react";
import CivicFilter from "./CivicFilter";
import styles from "./CivicFilters.module.css";

interface Props<K extends string> {
  subject: string;
  options: { key: K; label: string; count?: number }[];
  active: K;
  onSelect: (key: K) => void;
  search: string;
  onSearch: (value: string) => void;
  placeholder: string;
}

export default function CivicFilters<K extends string>({
  subject, options, active, onSelect, search, onSearch, placeholder,
}: Props<K>) {
  return (
    <div className={styles.toolbar}>
      <div className={styles.filters} role="group" aria-label={`Filter ${subject}`}>
        {options.map(({ key, label, count }) => (
          <CivicFilter key={key} active={active === key} onClick={() => onSelect(key)}>
            {label}
            <span className={styles.count}>{count ?? "–"}</span>
          </CivicFilter>
        ))}
      </div>
      <label className={styles.search}>
        <Search size={14} aria-hidden />
        <input type="search" aria-label={`Search ${subject}`} placeholder={placeholder}
          value={search} onChange={(event) => onSearch(event.target.value)} />
      </label>
    </div>
  );
}
