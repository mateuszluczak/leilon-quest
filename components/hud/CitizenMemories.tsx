"use client";

import { useTranslation } from "@/lib/i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCityUpdate } from "@/lib/sseClient";
import { formatHarptosDate } from "@/lib/harptos";
import type { CitizenMemory } from "@/lib/schema";

export function useMemories(citizenId: number) {
  const [entries, setEntries] = useState<CitizenMemory[] | null>(null);
  const [failed, setFailed] = useState(false);
  const request = useRef<AbortController | null>(null);
  const reload = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    try {
      const response = await fetch(`/api/citizens/${citizenId}/memories`, { signal: controller.signal, cache: "no-store" });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (!controller.signal.aborted) {
        setEntries(data);
        setFailed(false);
      }
    } catch {
      if (!controller.signal.aborted) {
        setEntries(null);
        setFailed(true);
      }
    }
  }, [citizenId]);
  useEffect(() => {
    void reload();
    return () => request.current?.abort();
  }, [reload]);
  useCityUpdate(reload);
  return { entries, failed, reload };
}

export default function CitizenMemories({ citizenId }: { citizenId: number }) {
  const tr = useTranslation();
  const { entries, failed, reload } = useMemories(citizenId);
  const [expanded, setExpanded] = useState(false);
  return <section className="citizen-profile-section">
    <div className="citizen-profile-section-title">
      <h3>{tr("Memories")}</h3>
      {entries && entries.length > 3 && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? tr("Show fewer") : tr.format("Show all ({0})", entries.length)}
      </button>}
      {failed && <button type="button" onClick={reload}>{tr("Unable to load memories. Retry")}</button>}
    </div>
    {!failed && !entries?.length && <p className="citizen-profile-connections" role="status">
      {entries === null ? tr("Loading memories…") : tr("No memories recorded yet.")}
    </p>}
    {entries && entries.length > 0 && <ol className="citizen-memories">
      {(expanded ? entries : entries.slice(0, 3)).map(memory =>
        <li key={memory.id}>
          <time dateTime={memory.gameDate}>{formatHarptosDate(memory.gameDate)}</time>
          <p>{tr.language === "pl" && memory.contentPl || memory.content}</p>
        </li>)}
    </ol>}
  </section>;
}
