"use client";

import { useTranslation } from "@/lib/i18n";
import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Mention } from "@/lib/quest-mentions";
import CitizenProfileViewer from "./CitizenProfileViewer";

export default function QuestText({ text, mentions, onQuest }: { text: string; mentions?: Mention[]; onQuest?: (id: number) => void }) {
  const tr = useTranslation();
  const [selected, setSelected] = useState<number | null>(null);
  // Gazette text is already formatted. Built-in quest descriptions can
  // change length, so resolve the original names again in reading order.
  const source = text;
  if (!onQuest) text = tr.quest(source);
  if (!mentions?.length) return text;
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const mention of mentions) {
    const {id, kind} = mention;
    const label = source.slice(mention.start, mention.end);
    const start = source === text ? mention.start : text.indexOf(label, cursor);
    if (start < 0) continue;
    const end = start + label.length;
    parts.push(text.slice(cursor, start),
      <button key={start} type="button" className="quest-citizen-link" aria-haspopup="dialog"
        title={kind === "quest" ? tr("View quest") : tr("View citizen profile")}
        onClick={() => kind === "quest" ? onQuest?.(id) : setSelected(id)}>{text.slice(start, end)}</button>);
    cursor = end;
  }
  return <>{parts}{text.slice(cursor)}
    {selected !== null && createPortal(
      <CitizenProfileViewer citizenId={selected} onClose={() => setSelected(null)} />, document.body
    )}
  </>;
}
