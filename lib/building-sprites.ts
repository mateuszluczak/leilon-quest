const LEVEL_ORDER = ["ruined", "level_1", "level_2", "level_3", "level_4"] as const;

/**
 * Returns all sprite URLs to try for a building, highest level first. When
 * `underConstruction` is true, the optional `<id>-building.png` scaffold sprite
 * is tried first; if it's missing the regular level sprites are used as
 * fallbacks via the `onError` chain.
 */
export function spriteFallbacks(id: string, level: string, underConstruction = false): string[] {
  const idx = LEVEL_ORDER.indexOf(level as typeof LEVEL_ORDER[number]);
  if (idx < 0) return [];
  const levelSprites = LEVEL_ORDER.slice(0, idx + 1)
    .reverse()
    .map((l) => `/sprites/buildings/${id}-${l}.png`);
  return underConstruction
    ? [`/sprites/buildings/${id}-building.png`, ...levelSprites]
    : levelSprites;
}

export function missingSpriteWarning(id: string, level: string, sprites: string[]) {
  const [target, ...fallbacks] = spriteFallbacks(id, level);
  if (!target || sprites.includes(target)) return "";
  const fallback = fallbacks.find(path => sprites.includes(path));
  return `Missing ${target.split("/").pop()}. The map will use ${fallback?.split("/").pop() ?? "a placeholder"}.`;
}
