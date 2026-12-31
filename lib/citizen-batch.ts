import { pickFirstName, pickLastName, rollAge, rollGender, rollRace } from "./names";
import { compatibleTraits, MAX_TRAITS, TRAIT_IDS, type TraitId } from "./traits";

export const BATCH_LIMIT = 50;

export function rollTrait(others: TraitId[], previous?: TraitId) {
  const pool = TRAIT_IDS.filter(id => id !== previous && compatibleTraits([...others, id]));
  return pool[Math.floor(Math.random() * pool.length)];
}

export function rollTraits() {
  const count = Math.floor(Math.random() * (MAX_TRAITS + 1));
  const traits: TraitId[] = [];
  while (traits.length < count) traits.push(rollTrait(traits));
  return traits;
}

export function rollCitizen(people: { firstName: string; lastName: string }[]) {
  const race = rollRace();
  const gender = rollGender();
  return {
    firstName: pickFirstName(race, gender, people),
    lastName: pickLastName(race, people),
    age: rollAge(), race, gender, traits: rollTraits(),
  };
}

export type Candidate = ReturnType<typeof rollCitizen>;
