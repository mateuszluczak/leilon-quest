import { citizenTypeLabel, hasWorkingHealth } from "./names";
import { citizenRoleLabel } from "./trades";
import type { Citizen } from "./schema";

import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

export type Walker = string;

// Explicit public fields only. Never pass a full citizen record to the map.
function profile(c: Citizen, residents: Citizen[]) {
  const spouse = c.spouseId && residents.find(p => p.id === c.spouseId && !p.draft && !p.concealed);
  return {
    ...(spouse ? {spouseId: spouse.id} : {}),
    id: c.id, name: [c.firstName, c.lastName].filter(Boolean).join(" "),
    age: c.age, gender: c.gender, race: c.race, portrait: c.portrait, status: c.status,
    role: citizenRoleLabel(c), buildingId: c.buildingId,
  };
}
export type WalkerProfile = ReturnType<typeof profile>;

export function availableWalkers() {
  return readdirSync(join(process.cwd(), "public/sprites/walking"), { withFileTypes: true })
    .filter(file => file.isFile() && /^[a-zA-Z0-9_-]+\.png$/.test(file.name))
    .map(file => file.name.slice(0, -4))
    .filter(name => name !== "galio-sleep" && name !== "hazz-bored")
    .sort();
}

export function daytimeWalkers(residents: Citizen[], hidden: string[], concealed: string[]) {
  const sprites = new Set(availableWalkers());
  const walkerProfiles: Record<string, WalkerProfile> = {};
  const walkerLines: Record<string, string[]> = {};
  for (const c of residents) {
    const name = c.walkingSprite;
    if (name && sprites.has(name) &&
      c.role === "notable" && !c.draft && !c.away && !c.concealed &&
      hasWorkingHealth(c.status) &&
      (!c.buildingId || (!hidden.includes(c.buildingId) && !concealed.includes(c.buildingId))) &&
      (name !== "brina" || c.buildingId === "market") &&
      (name !== "ailon" || c.buildingId === "tavern") &&
      (name !== "torver" || c.buildingId === "smithy")
    ) {
      walkerProfiles[name] = profile(c, residents);
    }
  }
  for (const folder of ["notable", "notables"]) {
    const dir = join(process.cwd(), "public/audio", folder);
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir).sort()) {
      const match = /^([a-z0-9_-]+)_[1-5]\.mp3$/i.exec(file);
      if (!match || !Object.hasOwn(walkerProfiles, match[1])) continue;
      const lines = walkerLines[match[1]] ??= [];
      if (!lines.some(path => path.endsWith("/"+file))) lines.push(folder+"/"+file);
    }
  }
  return { walkers: Object.keys(walkerProfiles), walkerProfiles, walkerLines };
}

export function walkerCandidates(residents: Citizen[], hidden: string[], concealed: string[]) {
  const pools: Record<string, WalkerProfile[]> = {};
  const workplaces = ["fishery", "lumberyard", "barracks", "palisade", "builders_guild", "market"];
  for (const c of residents) {
    if (c.age < 3 || c.offDuty || c.role !== "citizen" || c.draft || c.concealed || c.away || !hasWorkingHealth(c.status)) continue;
    const type = citizenTypeLabel(c);
    const key = c.buildingId;
    if (key && (hidden.includes(key) || concealed.includes(key))) continue;
    const person = profile(c, residents);
    if (type === "Citizen" && c.age >= 18 && key !== "barracks" && key !== "palisade") (pools.tavern ??= []).push(person);
    if (key) {
      if (type === "Citizen" && workplaces.includes(key)) (pools[key] ??= []).push(person);
    } else if (type === "Child") (pools.child ??= []).push(person);
    else if (type === "Elder") (pools.elder ??= []).push(person);
    else (pools.adult ??= []).push(person);
  }
  return pools;
}

export function residentialPool(residents: Citizen[]) {
  const counts = { child: 0, elder: 0, adult: 0 };
  for (const c of residents) {
    if (c.age < 3 || c.offDuty || c.role !== "citizen" || c.draft || c.concealed || c.away || c.buildingId || !hasWorkingHealth(c.status)) continue;
    const type = citizenTypeLabel(c);
    counts[type === "Child" ? "child" : type === "Elder" ? "elder" : "adult"]++;
  }
  return counts;
}
