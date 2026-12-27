import type { Citizen, CitizenParent, CitizenSibling } from "./schema";
import { citizenTypeLabel, isNamedRace, pickFirstName, rollGender } from "./names";

export type Pair = [Citizen, Citizen];

export function familyPairs(all: Citizen[], parents: CitizenParent[], siblings: CitizenSibling[]) {
  // Include hidden and deceased relatives when checking kinship.
  const lineage = new Map<number, number[]>();
  function link(a:number,b:number) {
    lineage.set(a,[...lineage.get(a)??[],b]);
  }
  for(const p of parents) link(p.childId,p.parentId);
  for(const s of siblings) {
    link(s.firstId,s.secondId);
    link(s.secondId,s.firstId);
  }
  const claimed = new Set(all.map(c=>c.spouseId));
  const adults = all.filter(c=>!c.draft && !c.away && !c.concealed && c.status!=="dead" && c.age>=18);
  const ancestors = adults.map(c=>{
    const ids = new Set([c.id]);
    for(const id of ids) for(const parent of lineage.get(id)??[]) ids.add(parent);
    return ids;
  });
  const weddings:Pair[] = [], births:Pair[] = [];
  const single = (c:Citizen)=>c.spouseId===null && !claimed.has(c.id);
  for(const [i,a] of adults.entries()) {
    for(let j=i+1;j<adults.length;j++) {
      const b=adults[j];
      if([...ancestors[i]].some(id=>ancestors[j].has(id))) continue;
      if(single(a) && single(b)) {
        weddings.push([a,b]);
      } else if(a.spouseId===b.id && b.spouseId===a.id && a.gender!==b.gender) {
        const [mother,father]=a.gender==="female"?[a,b]:[b,a];
        if(isNamedRace(mother.race) && citizenTypeLabel({...mother,role:"citizen"})!=="Elder")
          births.push([mother,father]);
      }
    }
  }
  return {weddings,births};
}

export function newborn([mother,father]:Pair, all:Citizen[]) {
  const race=mother.race;
  if(!isNamedRace(race)) throw new Error("Missing name pool");
  const gender=rollGender();
  const lastName=mother.lastName || father.lastName;
  const recent=all.filter(c=>c.lastName===lastName).map(c=>c.firstName);
  return {firstName:pickFirstName(race,gender,all,recent),lastName,race,gender,age:0};
}
