import { displayRecord } from "./resource-display";
import type { Citizen, Quest, TownRecord } from "./schema";

type Identity = Pick<Citizen, "id" | "firstName" | "lastName" | "draft" | "concealed">;
export type Mention = { start: number; end: number; id: number; kind?: "quest" };
export type QuestLinks = { mentions?: { title: Mention[]; description: Mention[]; descriptionPl?: Mention[] } };
export type LinkedQuest = Quest & QuestLinks;

const normalize = (name: string) => name.trim().replace(/\s+/g, " ").replace(/’/g, "'").toLowerCase();
const escapeName = (name: string) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+").replace(/'/g, "['’]");

// Resolve the longest name first. Only send offsets for visible, unambiguous people.
function matcher(residents: Identity[], isDm: boolean, quests: Quest[] = []) {
  const names = new Map<string, number | null>();
  for (const c of residents) {
    if (!isDm && c.draft) continue;
    const id = !isDm && c.concealed ? null : c.id;
    for (const name of new Set([normalize(c.firstName), normalize(`${c.firstName} ${c.lastName}`)])) {
      if (name) names.set(name, names.has(name) ? null : id);
    }
  }
  const titles = new Map<string, number | null>();
  for (const q of quests) {
    const title = normalize(q.title);
    if (!title) continue;
    titles.set(title, titles.has(title) ? null : q.id);
  }
  if (!names.size && !titles.size) return () => [];

  const alternatives = [...new Set([...names.keys(), ...titles.keys()])].sort((a,b) => b.length - a.length).map(escapeName).join("|");
  const word = "[\\p{L}\\p{M}\\p{N}_-]";
  const pattern = new RegExp(`(?<!${word})(?:${alternatives})(?!${word})`, "giu");
  return function mentions(text: string): Mention[] {
    const result: Mention[] = [];
    for (const match of text.matchAll(pattern)) {
      const key = normalize(match[0]);
      const questId = titles.get(key);
      if (titles.has(key)) {
        // Only resolve a title shared with a person in explicit quest announcements.
        if (questId != null && (!names.has(key) || /quest(?: added)?:?\s*["“]$/iu.test(text.slice(0, match.index)))) {
          result.push({ start: match.index, end: match.index + match[0].length, id: questId, kind: "quest" });
        }
        continue;
      }
      const id = names.get(key);
      if (id != null) result.push({ start: match.index, end: match.index + match[0].length, id });
    }
    return result;
  };
}

export function linkQuests(quests: Quest[], residents: Identity[], isDm: boolean): LinkedQuest[] {
  const mentions = matcher(residents, isDm);
  return quests.map(q => ({ ...q, mentions: { title: mentions(q.title), description: mentions(q.description), ...(q.descriptionPl && {descriptionPl: mentions(q.descriptionPl)}) } }));
}

export type LinkedRecord = TownRecord & { mentions: Mention[] };

export function linkGazette(records: TownRecord[], quests: Quest[], residents: Identity[], isDm: boolean) {
  const visible = quests.filter(q => isDm || !q.draft);
  const mentions = matcher(residents, isDm, visible);
  const referenced = new Set<number>();
  const linked = records.map(record => {
    const links = mentions(displayRecord(record));
    for (const link of links) if (link.kind === "quest") referenced.add(link.id);
    return { ...record, mentions: links };
  });
  return { records: linked, quests: linkQuests(visible.filter(q => referenced.has(q.id)), residents, isDm) };
}
