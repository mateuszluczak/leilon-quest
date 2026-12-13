import type { Citizen, CitizenParent, CitizenSibling } from "./schema";
import type { CitizenRelative, FamilyState } from "./types";

export function familyState(id: number, citizens: Citizen[], parentage: CitizenParent[], siblings: CitizenSibling[] = []): FamilyState {
  return {
    siblingIds: siblings.filter((r) => r.firstId === id || r.secondId === id).map((r) => r.firstId === id ? r.secondId : r.firstId).sort((a, b) => a - b),
    spouseId: citizens.find((c) => c.id === id)?.spouseId ?? null,
    parentIds: parentage.filter((r) => r.childId === id).map((r) => r.parentId).sort((a, b) => a - b),
    childIds: parentage.filter((r) => r.parentId === id).map((r) => r.childId).sort((a, b) => a - b),
  };
}

/** Includes spouse claims so a stale editor cannot overwrite another person's marriage change. */
export function familyRevision(id: number, citizens: Citizen[], parentage: CitizenParent[], siblings: CitizenSibling[] = []) {
  const state = familyState(id, citizens, parentage, siblings);
  const { siblingIds, ...existing } = state;
  return JSON.stringify({ ...existing,
    spousePartnerId: citizens.find((c) => c.id === state.spouseId)?.spouseId ?? null,
    spouseClaims: citizens.filter((c) => c.spouseId === id).map((c) => c.id).sort((a, b) => a - b),
    ...(siblingIds.length ? { siblingIds } : {}),
  });
}

export function hasAncestryCycle(parentage: CitizenParent[]): boolean {
  const children = new Map<number, number[]>();
  for (const { parentId, childId } of parentage) children.set(parentId, [...(children.get(parentId) ?? []), childId]);
  const visiting = new Set<number>();
  const visited = new Set<number>();
  function visit(id: number): boolean {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    if ((children.get(id) ?? []).some(visit)) return true;
    visiting.delete(id);
    visited.add(id);
    return false;
  }
  return [...children.keys()].some(visit);
}

export function relativesFor(id: number, visibleCitizens: Citizen[], parentage: CitizenParent[], isDm: boolean, siblingLinks: CitizenSibling[] = []): CitizenRelative[] {
  const citizen = visibleCitizens.find((c) => c.id === id);
  if (!citizen || (citizen.concealed === 1 && !isDm)) return [];
  const byId = new Map(visibleCitizens.map((c) => [c.id, c]));
  // Invisible parents must not reveal sibling relationships indirectly.
  const visibleParentage = parentage.filter((r) => byId.has(r.parentId) && byId.has(r.childId));
  const state = familyState(id, visibleCitizens, visibleParentage, siblingLinks);
  const result: CitizenRelative[] = [];
  function add(relativeId: number, relationship: CitizenRelative["relationship"]) {
    const relative = byId.get(relativeId);
    if (!relative || relative.id === id) return;
    const concealed = relative.concealed === 1 && !isDm;
    const gender = concealed ? null : relative.gender;
    const labels = {
      spouse: gender === "female" ? "Wife" : gender === "male" ? "Husband" : "Spouse",
      parent: gender === "female" ? "Mother" : gender === "male" ? "Father" : "Parent",
      child: gender === "female" ? "Daughter" : gender === "male" ? "Son" : "Child",
      sibling: gender === "female" ? "Sister" : gender === "male" ? "Brother" : "Sibling",
    };
    result.push({ id: relative.id, name: concealed ? "???" : `${relative.firstName} ${relative.lastName}`,
      relationship, label: labels[relationship], deceased: relative.status === "dead", concealed });
  }
  if (state.spouseId) add(state.spouseId, "spouse");
  state.parentIds.forEach((parent) => add(parent, "parent"));
  state.childIds.forEach((child) => add(child, "child"));
  const siblings = new Set([...state.siblingIds, ...visibleParentage.filter((r) => state.parentIds.includes(r.parentId) && r.childId !== id).map((r) => r.childId)]);
  siblings.forEach((sibling) => add(sibling, "sibling"));
  return result;
}
