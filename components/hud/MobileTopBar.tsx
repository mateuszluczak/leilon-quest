"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import type { City } from "@/lib/schema";
import styles from "./CityHeader.module.css";
import { formatHarptosDate } from "@/lib/harptos";

export default function MobileTopBar({ city, onRefresh }: { city: City; onRefresh: () => Promise<boolean> }) {
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  return <header className="mobile-city-header">
    <div><h1 className={styles.heading}>City of Leilon</h1><p className={styles.date}>{formatHarptosDate(city.currentDate)}</p></div>
    <button type="button" aria-label="Refresh city" disabled={refreshing} onClick={async () => {
      setRefreshing(true);
      try { setFailed(!await onRefresh()); } finally { setRefreshing(false); }
    }}><RefreshCw size={18} className={refreshing ? "animate-spin" : ""} /><span>{refreshing ? "Refreshing…" : "Refresh"}</span></button>
    {failed && <p role="alert" className="mobile-refresh-error">Could not refresh. Try again.</p>}
  </header>;
}
