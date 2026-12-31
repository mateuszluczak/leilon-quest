import { storageLimit } from "./storage";
import { readLand } from "@/lib/plots";
import { eventPool, type EventPool } from "./event-details";
import { randomInt, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { db } from "./db";
import { familyPairs, newborn, type Pair } from "./family-events";
import { syncPopulation } from "./create-citizen";
import { citizenParents, citizenSiblings, type Citizen, buildings, citizens, city, cityEvents, townRecords } from "./schema";
import { isBuildingClosed, townSafety, type Level } from "./game-data";
import { workplaces } from "./gates";
import { roster } from "./roster";
import { withWorkforce } from "./trades";
import { canWork } from "./names";
import { cityConditions } from "./resources";
import { foodBudget } from "./traits";

type Connection = Pick<typeof db, "select" | "insert" | "update" | "delete">;
type Text = { pl: string; en: string };
type Effect = { gold?: number; food?: number; materials?: number; morale?: number };
type Person = { id: number; name: string };
export type Proposal = { key: string; title: Text; effect: Effect; people: Person[]; baby?: ReturnType<typeof newborn> };
type Option = Omit<Proposal,"people"> & { weight: number; pool: Person[]; pairs?: Pair[]; residents?: Citizen[] };

export function eventDeck(tx: Connection) {
  const town = tx.select().from(city).where(eq(city.id,1)).get()!;
  const all = roster(tx);
  const residents = all.filter(c => !c.draft);
  const living = residents.filter(c => c.status !== "dead");
  const present = living.filter(c => !c.away).length;
  const sites = withWorkforce(workplaces(tx.select().from(buildings).all(), town.palisadeLevel, town.plotState),
    residents, !!town.professionsEnabled, town.currentDate).filter(b => !JSON.parse(town.hiddenBuildings).includes(b.id));
  const morale = cityConditions(town,sites,present,residents.length-living.length,living.filter(c=>c.status==="injured").length).effectiveMorale;
  const active = sites.filter(b => b.level !== "ruined" && !b.upgradeEndDate && !isBuildingClosed(b));
  const site = (id: string) => active.find(b => b.id === id);
  const guards = site("barracks");
  const safety = townSafety((guards?.level ?? "ruined") as Level, guards?.workers ?? 0, town.palisadeLevel,
    present, guards?.effectiveWorkers, site("palisade")?.workers);
  const security = Math.min(99, (town.lastPatrol ?? safety.patrol) + safety.palisade);
  const crew = living.filter(c => !c.offDuty && !c.concealed && canWork(c) && c.buildingId && site(c.buildingId));
  const builders = crew.filter(c => c.buildingId === "builders_guild");
  const options: Option[] = [];
  function add(key: string, pl: string, en: string, weight: number, effect: Effect, workers: typeof crew = []) {
    const pool = workers.map(c => ({id:c.id, name:(c.firstName+" "+c.lastName).trim()}));
    options.push({key,title:{pl,en},weight:Math.max(1,Math.round(weight)),effect,pool});
  }
  // Weights are relative to other eligible events, not independent probabilities.
  const unrest = (100 - morale) / 100;
  const risk = (100 - security) / 100;
  const room=storageLimit(sites);
  if (town.food+12<=room && site("fishery")?.workers) add("catch","Wyjątkowo obfite połowy","Bumper catch",14 + morale*.06,{food:12});
  if (site("pinchwit_farm") && town.gold >= 6) add("goats","Choroba kóz Pinchwita. Zakup lekarstw","Pinchwit’s goats fell ill. Medicine purchased",8,{gold:-6});
  if (site("market")) add("merchant","Bogaty kupiec opłacił miejsce na targu","A wealthy merchant paid for a market stall",5 + security*.15,{gold:10});
  if (morale < 0 && crew.length >= 2) add("strike","Strajk robotników","Workers on strike",8 + (-morale)*.35,{},crew);
  if (town.materials >= 5) add("theft","Kradzież materiałów budowlanych","Building supplies stolen",2 + risk*25,{materials:-5});
  if (readLand(town.plotState).project || sites.some(b=>b.upgradeEndDate)) add("find","Sprzedano srebrną broszę znalezioną na budowie","Silver brooch found during construction and sold",12,{gold:15});
  if (town.food >= 10 + foodBudget(residents,active).total) add("sale","Sprzedaż nadwyżek żywności","Sale of surplus food",8 + security*.09,{food:-10,gold:5});
  if (builders.length >= 2) add("brawl","Bójka budowniczych","Builders’ brawl",3 + risk*8 + unrest*8,{},builders);
  if(town.materials+3<=room) add("driftwood","Fale wyrzuciły na brzeg drewno","Driftwood washed ashore",10 + morale*.07,{materials:3});
  if (present && town.morale <= 97) add("feast","Sąsiedzka uczta na rynku","A neighbourhood feast",8 + morale*.06,{morale:3});
  const {weddings,births}=familyPairs(all,tx.select().from(citizenParents).all(),tx.select().from(citizenSiblings).all());
  const familyWeight=Math.max(1,Math.round(3+morale*.025+security*.015));
  if(weddings.length) options.push({key:"wedding",title:{pl:"Ślub w Leilon",en:"A wedding in Leilon"},
    weight:familyWeight,effect:{},pool:[],pairs:weddings});
  if(births.length) options.push({key:"birth",title:{pl:"Narodziny dziecka",en:"A child is born"},
    weight:familyWeight,effect:{},pool:[],pairs:births,residents:all});
  return {town, morale, security, options};
}

export function drawEvent(options: Option[]): Proposal {
  let roll = randomInt(options.reduce((n,o)=>n+o.weight,0));
  const {key,title,effect,pool,pairs,residents} = options.find(o => (roll -= o.weight) < 0)!;
  if(pairs) {
    const pair=pairs[randomInt(pairs.length)];
    const people=pair.map(c=>({id:c.id,name:(c.firstName+" "+c.lastName).trim()}));
    return {key,title,effect,people,...(residents ? {baby:newborn(pair,residents)} : {})};
  }
  const candidates = [...pool];
  const people: Person[] = [];
  while (candidates.length && people.length < 2) people.push(...candidates.splice(randomInt(candidates.length),1));
  return {key,title,effect,people};
}

// Both indicators contribute up to 20 percentage points in either direction.
export function quietChance(morale: number, security: number) {
  return Math.max(10, Math.min(90, Math.round(50 + morale*.2 + (security-50)*.4)));
}

export function rollAdvanceEvent(tx: Connection, roll = randomInt(100)) {
  const deck = eventDeck(tx);
  if (roll < quietChance(deck.morale,deck.security)) return false;
  return rollEvent(tx,deck);
}

export function rollEvent(tx: Connection, deck = eventDeck(tx)) {
  const gameDate = deck.town.currentDate;
  const values = {token:randomUUID(),proposal:drawEvent(deck.options)};
  return tx.insert(cityEvents).values({gameDate,...values}).onConflictDoUpdate({
    target:cityEvents.gameDate,set:values,setWhere:eq(cityEvents.approved,0),
  }).run().changes > 0;
}

export function eventView(tx: Connection) {
  const {town,morale,security,options} = eventDeck(tx);
  const date = town.currentDate;
  const current = tx.select().from(cityEvents).where(eq(cityEvents.gameDate,date)).get();
  const total = options.reduce((n,o)=>n+o.weight,0);
  return {date,morale,security,quiet:quietChance(morale,security),current,options:options.map(({key,title,weight})=>({key,title,weight,chance:100*weight/total}))};
}
export type EventView = ReturnType<typeof eventView>;

// Existing rows use 0 for an undecided proposal and 1 for an already
// published event. A queued event has no public effects until settlement.
export const QUEUED = 2;
export function decideEvent(tx: Connection, action: "roll"|"resolve"|"approve"|"discard"|"chance", token: string | null, date: string, pool:EventPool="all") {
  const deck = eventDeck(tx);
  const {town,options} = deck;
  const row = tx.select().from(cityEvents).where(eq(cityEvents.gameDate,date)).get();
  if (date !== town.currentDate) return false;
  if (action==="chance") {
    if (!row) rollAdvanceEvent(tx);
    return true;
  }
  if (row?.approved===1 || (row?.token ?? null) !== token) return false;
  if (action === "roll") {
    if(row?.approved) return false;
    const eligible = options.filter(o=>pool==="all" || eventPool(o.key)===pool);
    return eligible.length>0 && rollEvent(tx,{...deck,options:eligible});
  }
  if (!row) return false;
  if (action === "discard") {
    tx.delete(cityEvents).where(eq(cityEvents.gameDate,date)).run();
    return true;
  }
  if (row.approved || !canApply(row.proposal,deck)) return false;
  if (action === "resolve") {
    if (!applyEvent(tx,row.proposal)) return false;
    tx.update(cityEvents).set({approved:1}).where(eq(cityEvents.gameDate,date)).run();
    return true;
  }
  tx.update(cityEvents).set({approved:QUEUED}).where(eq(cityEvents.gameDate,date)).run();
  return true;
}

// The caller owns the transaction, including any day settlement and publication.
function canApply(proposal:Proposal, {options}:ReturnType<typeof eventDeck>) {
  const {key,people}=proposal;
  const option = options.find(o=>o.key===key);
  if (!option) return false;
  const baby=proposal.baby;
  if(option.pairs) {
    const pair=option.pairs.find(pair=>pair.every((c,i)=>c.id===people[i]?.id && (c.firstName+" "+c.lastName).trim()===people[i].name));
    if(!pair || people.length!==2) return false;
    return key==="wedding" || !!baby && baby.race===pair[0].race && baby.lastName===(pair[0].lastName||pair[1].lastName);
  }
  return people.every(p=>option.pool.some(c=>c.id===p.id && c.name===p.name));
}

export function applyEvent(tx:Connection, proposal:Proposal) {
  const deck=eventDeck(tx);
  if (!canApply(proposal,deck)) return false;
  const {town}=deck;
  const date=town.currentDate;
  const {key,people,baby,effect}=proposal;
  if(key==="wedding") {
    for(const [i,c] of people.entries()) tx.update(citizens).set({spouseId:people[1-i].id}).where(eq(citizens.id,c.id)).run();
  } else if(baby) {
    const child=tx.insert(citizens).values(baby).returning().get();
    tx.insert(citizenParents).values(people.map(c=>({parentId:c.id,childId:child.id}))).run();
    syncPopulation(tx);
  } else {
    for (const p of people) tx.update(citizens).set({offDuty:1}).where(eq(citizens.id,p.id)).run();
  }
  const {gold=0,food=0,materials=0,morale=0} = effect;
  tx.update(city).set({gold:town.gold+gold,food:town.food+food,materials:town.materials+materials,morale:town.morale+morale}).where(eq(city.id,1)).run();
  tx.insert(townRecords).values({type:"event",gameDate:date,realTs:new Date().toISOString(),description:eventDescription(proposal,false),descriptionPl:eventDescription(proposal,true)}).run();
  return true;
}

export function eventDescription({key,title,effect,people,baby}: Proposal, pl:boolean) {
  const couple=people.map(p=>p.name).join(pl?" i ":" and ");
  if(key==="wedding") return pl ? `W Leilon odbył się ślub. Nowożeńcy to ${couple}.` : `${couple} married in Leilon.`;
  if(baby) {
    const name=(baby.firstName+" "+baby.lastName).trim();
    return pl ? `W Leilon na świat przyszło dziecko — ${name}. Rodzice to ${couple}.` : `${couple} welcomed a child, ${name}, in Leilon.`;
  }
  const {gold=0,food=0,materials=0,morale=0} = effect;
    const names = people.map(p=>p.name).join(", ");
    const labels = pl ? ["złota","żywności","materiałów","morale"] : ["gold","food","materials","morale"];
    const changes = [gold,food,materials,morale].map((n,i)=>n ? (n>0?"+":"")+n+" "+labels[i] : "").filter(Boolean);
    return (pl ? title.pl : title.en) + ". " + (names ? names + (pl ? " — dzień przerwy w pracy." : " — one day off duty.") : changes.join(", ")+".");
}
