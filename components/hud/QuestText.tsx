"use client";

import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Mention } from "@/lib/quest-mentions";
import CitizenProfileViewer from "./CitizenProfileViewer";

export default function QuestText({ text, mentions, onQuest }: { text: string; mentions?: Mention[]; onQuest?: (id: number) => void }) {
  const [selected, setSelected] = useState<number | null>(null);
  if (!mentions?.length) return text;
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const { start, end, id, kind } of mentions) {
    parts.push(text.slice(cursor, start),
      <button key={start} type="button" className="quest-citizen-link" aria-haspopup="dialog"
        title={kind === "quest" ? "View quest" : "View citizen profile"}
        onClick={() => kind === "quest" ? onQuest?.(id) : setSelected(id)}>{text.slice(start, end)}</button>);
    cursor = end;
  }
  return <>{parts}{text.slice(cursor)}
    {selected !== null && createPortal(
      <CitizenProfileViewer citizenId={selected} onClose={() => setSelected(null)} />, document.body
    )}
  </>;
}
