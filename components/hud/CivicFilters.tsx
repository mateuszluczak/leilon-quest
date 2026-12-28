import { useTranslation } from "@/lib/i18n";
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
  searchAction?: React.ReactNode;
}

export default function CivicFilters<K extends string>({
  subject, options, active, onSelect, search, onSearch, placeholder, searchAction,
}: Props<K>) {
  const tr = useTranslation();
  return (
    <div className={styles.toolbar}>
      <div className={styles.filters} role="group" aria-label={tr.format("Filter {0}", subject)}>
        {options.map(({ key, label, count }) => (
          <CivicFilter key={key} active={active === key} onClick={() => onSelect(key)}>
            {tr(label)}
            <span className={styles.count}>{tr(count ?? "–")}</span>
          </CivicFilter>
        ))}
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
