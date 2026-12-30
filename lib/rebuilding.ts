export const goals = {
  buildings: { pl: "Poziom budynków", en: "Building level", max: 3, target: 3, weight: 40 },
  population: { pl: "Ludność", en: "Population", max: 100000, target: 100, weight: 20 },
  gold: { pl: "Złoto w skarbcu", en: "Treasury gold", max: 100000000, target: 1000, weight: 15 },
  morale: { pl: "Morale", en: "Morale", max: 100, target: 30, weight: 10 },
  safety: { pl: "Bezpieczeństwo", en: "Safety", max: 99, target: 90, weight: 10 },
  housing: { pl: "Zakwaterowanie", en: "Housing", max: 100, target: 100, weight: 5 },
};
export type Goal = keyof typeof goals;
export const keys = Object.keys(goals) as Goal[];
export type Goals = Record<Goal, { target: number; weight: number }>;

export const defaults = Object.fromEntries(keys.map(key => {
  const { target, weight } = goals[key];
  return [key, { target, weight }];
})) as Goals;

export function validGoals(value: unknown): value is Goals {
  if (!value || typeof value !== "object" || Object.keys(value).length !== keys.length) return false;
  const config = value as Goals;
  return keys.every(key => {
    const item = config[key];
    return item && Object.keys(item).length === 2 &&
      Number.isInteger(item.target) && item.target >= 1 && item.target <= goals[key].max &&
      Number.isInteger(item.weight) && item.weight >= 0 && item.weight <= 100;
  }) && keys.some(key => config[key].weight > 0);
}

export function readGoals(raw?: string | null): Goals {
  const config = raw && JSON.parse(raw);
  return validGoals(config) ? config : defaults;
}

export function rebuilding(config: Goals, levels: number[], metrics: Record<Exclude<Goal,"buildings">,number>) {
  const rows = keys.filter(key => config[key].weight > 0).map(key => {
    const { target, weight } = config[key];
    const current = key === "buildings" ? levels.reduce((sum, level) => sum + Math.min(level, target), 0) : metrics[key];
    const required = key === "buildings" ? levels.length * target : target;
    const ratio = required ? Math.min(1, Math.max(0, current / required)) : 1;
    return { key, weight, current, required, ratio, target };
  });
  const total = rows.reduce((sum, row) => sum + row.weight, 0);
  const score = rows.reduce((sum, row) => sum + row.weight * row.ratio, 0);
  const percent = rows.every(row => row.ratio === 1) ? 100 : Math.min(99, Math.floor(100 * score / total));
  return { rows, total, percent };
}
