import type { Level } from "./game-data";

export const GUILD_NAME = "Builders' Guild";
export const levels: Level[] = ["ruined", "level_1", "level_2", "level_3", "level_4"];
export const numerals = ["", "I", "II", "III", "IV"];

export function tierOf(level?: string) {
  return Math.max(0, levels.indexOf(level as Level));
}

export function guildRequirement(id: string, target: number, guildTier: number) {
  const required = id === "residential" ? Math.min(3, target) : target;
  return id !== "builders_guild" && required > guildTier
    ? `Requires ${GUILD_NAME} level ${numerals[required]}.`
    : null;
}

export function guildDowngradeBlocked(
  target: Level,
  buildings: { id: string; level: string; upgradeEndDate: string | null }[],
  palisadeLevel: number,
) {
  // A started project has already reserved its next level.
  const limit = tierOf(target);
  return palisadeLevel > limit || buildings.some(b =>
    b.id !== "builders_guild" && b.id !== "settlers_camp" && tierOf(b.level) + (b.upgradeEndDate ? 1 : 0) > limit
  );
}
