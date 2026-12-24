import { citizenTypeLabel, hasWorkingHealth } from "./names";
import type { Citizen } from "./schema";

import { readdirSync } from "node:fs";
import { join } from "node:path";

export type Walker = string;

export function availableWalkers() {
  return readdirSync(join(process.cwd(), "public/sprites/walking"), { withFileTypes: true })
    .filter(file => file.isFile() && /^[a-zA-Z0-9_-]+\.png$/.test(file.name))
    .map(file => file.name.slice(0, -4))
    .sort();
}

export function daytimeWalkers(residents: Citizen[], hidden: string[], concealed: string[]) {
  const sprites = new Set(availableWalkers());
  const walkerNames: Record<string, string> = {};
  for (const c of residents) {
    const name = c.walkingSprite;
    if (name && sprites.has(name) &&
      c.role === "notable" && !c.draft && !c.away && !c.concealed &&
      hasWorkingHealth(c.status) &&
      (!c.buildingId || (!hidden.includes(c.buildingId) && !concealed.includes(c.buildingId))) &&
      (name !== "brina" || c.buildingId === "market") &&
      (name !== "torver" || c.buildingId === "smithy")
    ) walkerNames[name] = [c.firstName, c.lastName].filter(Boolean).join(" ");
  }
  return { walkers: Object.keys(walkerNames), walkerNames };
}

export function residentialPool(residents: Citizen[]) {
  const counts = { child: 0, elder: 0, adult: 0 };
  for (const c of residents) {
    if (c.role !== "citizen" || c.draft || c.concealed || c.away || c.buildingId || !hasWorkingHealth(c.status)) continue;
    const type = citizenTypeLabel(c);
    counts[type === "Child" ? "child" : type === "Elder" ? "elder" : "adult"]++;
  }
  return counts;
}
