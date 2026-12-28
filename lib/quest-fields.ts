import type { Quest } from "./schema";

export const questFields = ["description", "descriptionPl", "objective", "objectivePl", "reward", "rewardPl"] as const;
export type QuestCopy = Record<typeof questFields[number], string>;

export function questCopy(input: Partial<Pick<Quest, keyof QuestCopy>>) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const values: Partial<QuestCopy> = {};
  for (const key of questFields) {
    const value = input[key];
    if (value === undefined) continue;
    if (typeof value !== "string" && value !== null) return null;
    values[key] = value?.trim() ?? "";
  }
  return values;
}

export function localQuestText(quest: Quest, field: "description" | "objective" | "reward", pl: boolean) {
  const polish = quest[`${field}Pl`];
  return (pl && polish) || quest[field] || polish || "";
}
