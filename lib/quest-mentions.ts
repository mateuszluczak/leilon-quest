import type { Citizen, Quest } from "./schema";

type Identity = Pick<Citizen, "id" | "firstName" | "lastName" | "draft" | "concealed">;
export type Mention = { start: number; end: number; id: number };
export type QuestLinks = { mentions?: { title: Mention[]; description: Mention[] } };
export type LinkedQuest = Quest & QuestLinks;

const normalize = (name: string) => name.trim().replace(/\s+/g, " ").replace(/’/g, "'").toLowerCase();
const escapeName = (name: string) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+").replace(/'/g, "['’]");

// Resolve the longest name first. Only send offsets for visible, unambiguous people.
export function linkQuests(quests: Quest[], residents: Identity[], isDm: boolean): LinkedQuest[] {
  const names = new Map<string, number | null>();
  for (const c of residents) {
    if (!isDm && c.draft) continue;
    const id = !isDm && c.concealed ? null : c.id;
    for (const name of new Set([normalize(c.firstName), normalize(`${c.firstName} ${c.lastName}`)])) {
      if (name) names.set(name, names.has(name) ? null : id);
    }
  }
  if (!names.size) return quests;
  const alternatives = [...names.keys()].sort((a,b) => b.length - a.length).map(escapeName).join("|");
  const word = "[\\p{L}\\p{M}\\p{N}_-]";
  const pattern = new RegExp(`(?<!${word})(?:${alternatives})(?!${word})`, "giu");
  function mentions(text: string): Mention[] {
    const result: Mention[] = [];
    for (const match of text.matchAll(pattern)) {
      const id = names.get(normalize(match[0]));
      if (id != null) result.push({ start: match.index, end: match.index + match[0].length, id });
    }
    return result;
  }
  return quests.map(q => ({ ...q, mentions: { title: mentions(q.title), description: mentions(q.description) } }));
}
