export const goals = {
  buildings: { pl: "Budynki strategiczne na poziomie III", en: "Level III strategic buildings", max: 1000, target: 5 },
  ruins: { pl: "Brak ruin", en: "No ruins", max: 0, target: 0 },
  population: { pl: "Mieszkańcy", en: "Residents", max: 100000, target: 100 },
  guards: { pl: "Strażnicy na służbie", en: "Guards on duty", max: 1000, target: 30 },
  gold: { pl: "Złoto w skarbcu", en: "Treasury gold", max: 100000000, target: 500 },
  morale: { pl: "Morale", en: "Morale", max: 100, target: 30 },
};
export type Goal = keyof typeof goals;
export const keys = Object.keys(goals) as Goal[];
export type Goals = Record<Goal, { target: number; enabled: boolean }>;

export const defaults = Object.fromEntries(keys.map(key => {
  return [key, { target: goals[key].target, enabled: true }];
})) as Goals;

export function validGoals(value: unknown): value is Goals {
  if (!value || typeof value !== "object" || Object.keys(value).length !== keys.length) return false;
  const config = value as Goals;
  return keys.every(key => {
    const item = config[key];
    return item && Object.keys(item).length === 2 &&
      Number.isInteger(item.target) && item.target >= (key==="ruins" ? 0 : 1) && item.target <= goals[key].max &&
      typeof item.enabled === "boolean";
  }) && keys.some(key => config[key].enabled);
}

export function readGoals(raw?: string | null): Goals {
  const config = raw && JSON.parse(raw);
  // Legacy saves used zero weight to disable a goal.
  if (config && keys.every(key => Number.isInteger(config[key]?.weight))) {
    const converted = Object.fromEntries(keys.map(key => [key, {
      target: config[key].target, enabled: config[key].weight > 0,
    }]));
    return validGoals(converted) ? converted : defaults;
  }
  return validGoals(config) ? config : defaults;
}

export function rebuilding(config: Goals, metrics: Record<Goal,number>) {
  const rows = keys.filter(key => config[key].enabled).map(key => {
    const { target } = config[key];
    const current = metrics[key];
    const required = target;
    const ratio = key === "ruins" ? Number(current === 0) : Math.min(1, Math.max(0, current / required));
    return { key, current, required, ratio, target };
  });
  const score = rows.reduce((sum, row) => sum + row.ratio, 0);
  const percent = rows.every(row => row.ratio === 1) ? 100 : Math.min(99, Math.floor(100 * score / rows.length + 1e-8));
  return { rows, percent };
}
