import type { TownRecord } from "./schema";
import { addDays } from "./harptos";
import { daysBetween } from "./resources";

type Resource = "gold" | "materials" | "food";
export type BalancePoint = { date: string; gold: number | null; materials: number | null; food: number | null };
export type ResourceHistory = { points: BalancePoint[]; incomplete: boolean };
const resources: Resource[] = ["gold", "materials", "food"];
const numeric = "([+-]?\\d+(?:\\.\\d+)?(?:e[+-]?\\d+)?)";
type Change = { delta: Record<Resource, number>; clamped?: boolean; days?: number };

/** Recognise the actual audit formats, never free-form reasons or donor notes. */
export function resourceChange(record: Pick<TownRecord, "type" | "description">): Change | null | undefined {
  const { type, description: text } = record;
  const delta = { gold: 0, materials: 0, food: 0 };
  if (type === "event") {
    const amounts = text.match(/\. ([+-]\d+ (?:gold|materials|food)(?:, [+-]\d+ (?:gold|materials|food))*)\.$/);
    if (!amounts) return undefined;
    const change = resourceChange({type:"resource", description:"Resources adjusted: " + amounts[1]});
    return change ? {delta:change.delta} : null;
  }
  if (type === "resource" && text.startsWith("Resources adjusted: ")) {
    const body = text.slice(20).split(". Reason: ")[0];
    const seen = new Set<string>();
    for (const piece of body.split(", ")) {
      const match = piece.match(new RegExp(`^${numeric} (gold|materials|food)$`, "i"));
      if (!match || seen.has(match[2]) || !Number.isFinite(Number(match[1]))) return null;
      seen.add(match[2]); delta[match[2] as Resource] = Number(match[1]);
    }
    return { delta, clamped: true };
  }
  if (type === "resource") {
    const match = text.match(new RegExp(`^Market: (Bought|Sold) ${numeric} (materials|food) for ${numeric} gold\\.$`, "i"));
    if (!match) return null;
    const buy = match[1].toLowerCase() === "bought";
    delta[match[3] as Resource] = Number(match[2]) * (buy ? 1 : -1);
    delta.gold = Number(match[4]) * (buy ? -1 : 1);
    return { delta };
  }
  if (type === "stash") {
    const match = text.match(new RegExp(`^Stash deposit: \\+${numeric} gold from `, "i"));
    return match ? { delta: { ...delta, gold: Number(match[1]) } } : null;
  }
  if (type === "time_advance") {
    const daily = text.match(new RegExp(`^Morning report(?: \\(production: \\d+%\\))?\\. Net: ${numeric} gold, ${numeric} materials, ${numeric} food\\.$`, "i"));
    if (daily) return {days:1,delta:{gold:Number(daily[1]),materials:Number(daily[2]),food:Number(daily[3])}};
    const match = text.match(new RegExp(`^Time advanced (\\d+) days? to .+\\. Net: ${numeric} gold, ${numeric} materials, ${numeric} food\\.$`, "i"));
    if (!match) return null;
    return { days: Number(match[1]), delta: { gold: Number(match[2]), materials: Number(match[3]), food: Number(match[4]) } };
  }
  if (type === "upgrade") {
    const refund=text.match(/\. Refund: ([\d.]+) gold, ([\d.]+) materials\./);
    if(refund)return {delta:{gold:Number(refund[1]),materials:Number(refund[2]),food:0}};
    const cost = text.match(new RegExp(`\\. Cost: ${numeric} gold, ${numeric} materials\\.`, "i"));
    if (cost) return { delta: { gold: -Number(cost[1]), materials: -Number(cost[2]), food: 0 } };
    if (/construction complete|construction cancelled|downgraded to/i.test(text)) return undefined;
    return null;
  }
  return undefined;
}

/** Reverse the audit from today's known balance; no interpolation of multi-day advances. */
export function buildResourceHistory(date: string, stock: Record<Resource, number>, records: TownRecord[]): ResourceHistory {
  const balance: Record<Resource, number | null> = { ...stock };
  let cursorDate = date;
  let incomplete = false;
  const points = new Map<string, BalancePoint>([[date, { date, ...balance }]]);
  function point(at: string) {
    if (at <= date && !points.has(at)) points.set(at, { date: at, ...balance });
  }
  for (const record of [...records].sort((a, b) => b.id - a.id)) {
    const change = resourceChange(record);
    if (change === undefined) continue;
    // A force-rewound calendar starts a new timeline; don't combine it with future entries.
    if (record.gameDate > cursorDate || change === null || !resources.every((r) => Number.isFinite(change.delta[r]))) { incomplete = true; break; }
    point(record.gameDate);
    for (const resource of resources) {
      const after = balance[resource];
      if (after === null) continue;
      const delta = change.delta[resource];
      if (delta === 0) continue;
      // Legacy adjustments logged the requested debit even when debt blocked it.
      if (change.clamped && resource === "gold" && after < 0 && delta < 0) continue;
      // A debit ending at zero may have been capped at the available balance.
      if (change.clamped && after === 0 && delta < 0) { balance[resource] = null; incomplete = true; }
      else balance[resource] = Math.round((after - delta) * 10000) / 10000;
    }
    cursorDate = change.days !== undefined ? addDays(record.gameDate, -change.days) : record.gameDate;
    if (change.days) point(cursorDate);
    if (daysBetween(cursorDate, date) > 30) break;
  }
  return { points: [...points.values()].filter((p) => daysBetween(p.date, date) <= 30).sort((a, b) => a.date.localeCompare(b.date)), incomplete };
}
