import { addDays } from "@/lib/harptos";
import { summarize, type ReportDay } from "@/lib/morning";
import { weatherForAdvance } from "@/lib/weather";
import { createHash, randomInt, randomUUID } from "node:crypto";
import { applyEvent, QUEUED, eventDescription, eventDeck, quietChance, drawEvent, type Proposal } from "@/lib/city-events";
import { PALISADE_PROJECT } from "@/lib/gates";
import { syncPopulation } from "@/lib/create-citizen";
import { roster } from "@/lib/roster";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { buildings, citizens, city, cityEvents, population, townRecords } from "@/lib/schema";
import { emitCityUpdate } from "@/lib/sse";
import { simulateTime } from "@/lib/simulateTime";
import { trainingStateOf, TRADES, tradeLevel, withWorkforce } from "@/lib/trades";
import { isDmAuthenticated } from "@/lib/auth";

function previewRevision(from: string, result: ReturnType<typeof simulateTime>, token?: string) {
  return createHash("sha256").update(JSON.stringify([from,result,token])).digest("hex");
}

function validDate(date: unknown): date is string {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

function validProduction(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 100;
}

const invalidProduction = () => NextResponse.json({ error: "Production must be a whole percentage from 0 to 100." }, { status: 400 });

export async function GET(req: NextRequest) {
  if (!await isDmAuthenticated()) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const raw = req.nextUrl.searchParams.get("firstDayProduction") ?? "100";
  const firstDayProduction = Number(raw);
  if (!/^\d+$/.test(raw) || !validProduction(firstDayProduction)) return invalidProduction();
  const newDate = req.nextUrl.searchParams.get("newDate");
  if (!validDate(newDate)) return NextResponse.json({ error: "Invalid date." }, { status: 400 });
  return settle(newDate, firstDayProduction, true);

}

export async function POST(req: NextRequest) {
  if (!await isDmAuthenticated()) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const { newDate, force, revision, firstDayProduction = 100, reviewDays, planId, decision } = await req.json() as {reviewDays?:boolean; planId?:string; decision?:string; newDate: unknown; force?: boolean; revision?: string; firstDayProduction?: unknown };
  if (!validProduction(firstDayProduction)) return invalidProduction();
  if (!validDate(newDate)) return NextResponse.json({ error: "Invalid date. Use YYYY-MM-DD." }, { status: 400 });
  if (reviewDays || planId) {
    const plan = planId ? plans.get(planId) : undefined;
    if (planId && (!plan || plan.to!==newDate || plan.production!==firstDayProduction || plan.expires<Date.now())) return stale();
    if (!reviewDays && (!revision || !plan?.complete)) return stale();
    return settle(newDate,firstDayProduction,!!reviewDays,false,revision,{plan,decision});
  }
  return settle(newDate, firstDayProduction, false, force, revision);
}

// Roll back the exact same settlement for previews, including birth IDs,
// temporary absences, family links and the private Gazette entry.
class Rollback {
  constructor(readonly response: NextResponse) {}
}

// Future proposals are private to the review. Only opaque IDs leave the server.
// A lost/expired review must be repeated, never committed with different rolls.
type Plan = {from:string;to:string;production:number;expires:number;complete:boolean;
  rolls:(Proposal|null)[];prefix:string};
type Review = {plan?:Plan;decision?:string};
const plans=new Map<string,Plan>();
function storePlan(plan:Plan) {
  for(const [id,p] of plans) if(p.expires<Date.now()) plans.delete(id);
  if(plans.size>=64) plans.delete(plans.keys().next().value!);
  const id=randomUUID();
  plans.set(id,plan);
  return id;
}
const stale=()=>NextResponse.json({error:"City changed. Review the new preview."},{status:409});
function settle(newDate:string, firstDayProduction:number, previewOnly:boolean, force=false, revision?:string, review?:Review) {
  try {
    return runSettlement(newDate,firstDayProduction,previewOnly,force,revision,review);
  } catch (error) {
    if (error instanceof Rollback) return error.response;
    throw error;
  }
}

function runSettlement(newDate:string, firstDayProduction:number, previewOnly:boolean, force:boolean, revision?:string, review?:Review) {
  const result = db.transaction((tx) => {
    const start=tx.select().from(city).where(eq(city.id,1)).get();
    if (!start || (!force && !previewOnly && newDate<=start.currentDate)) return null;
    const plan=review?.plan;
    if(plan && plan.from!==start.currentDate) throw new Rollback(stale());
    const rolls=plan?.rolls.slice() ?? [];
    const snapshots=createHash("sha256");
    const savePlan=(complete:boolean)=>storePlan({from:start.currentDate,to:newDate,production:firstDayProduction,
      expires:Date.now()+3600000,complete,rolls,prefix:snapshots.copy().digest("hex")});
    const journal:ReportDay[]=[];
    type Sim=ReturnType<typeof simulateTime>;
    const completed:Sim["completed"]=[], rested:string[]=[], accidents:Sim["accidents"]=[];
    let rates:Sim["rates"]|undefined;
    let firstEvent:typeof cityEvents.$inferSelect|undefined;
    let simulated:Sim;
    let date=start.currentDate;
    do {
      const target=date<newDate ? addDays(date,1) : newDate;
      const index=journal.length;
      const before = index===0 ? start : tx.select().from(city).where(eq(city.id,1)).get()!;
      let today = target>date ? tx.select().from(cityEvents).where(eq(cityEvents.gameDate,date)).get() : undefined;
      if (!index) firstEvent=today;
      if (today?.approved===0 && (!previewOnly || review)) throw new Rollback(NextResponse.json({error:"Approve or discard the pending event first."},{status:409}));
      // Day one uses the existing manual/chance workflow. Subsequent rolls see
      // all changes to the roster, production, safety and morale from prior days.
      if (review && index>0 && today && rolls.length===index-1) rolls.push(null);
      if(review && index>0 && !today) {
        const slot=index-1;
        if(slot===rolls.length) {
          if(!previewOnly) throw new Rollback(stale());
          const deck=eventDeck(tx);
          rolls.push(randomInt(100)<quietChance(deck.morale,deck.security) ? null : drawEvent(deck.options));
          if(rolls[slot]) throw new Rollback(NextResponse.json({planId:savePlan(false),proposal:rolls[slot],date}));
        } else if(plan && !plan.complete && slot===plan.rolls.length-1) {
          if(plan.prefix!==snapshots.copy().digest("hex")) throw new Rollback(stale());
          if(review.decision==="discard") rolls[slot]=null;
          else if(review.decision!=="approve") throw new Rollback(stale());
        }
        const proposal=rolls[slot];
        if(proposal) {
          today=tx.insert(cityEvents).values({gameDate:date,token:randomUUID(),proposal,approved:QUEUED}).returning().get();
        }
      }
      const queued = today?.approved===QUEUED ? today : undefined;
      if (queued && !applyEvent(tx,queued.proposal)) throw new Rollback(stale());
      const cityRow = queued ? tx.select().from(city).where(eq(city.id,1)).get()! : before;
      const originalCitizens = roster(tx);
      simulated = simulateTime({
        city: cityRow, buildings: tx.select().from(buildings).all(), citizens: originalCitizens,
        fallbackPopulation: tx.select().from(population).where(eq(population.id, 1)).get(),
      }, target, index===0 ? firstDayProduction : 100);
      rates ??= simulated.rates;
      completed.push(...simulated.completed);
      rested.push(...simulated.rested);
      accidents.push(...simulated.accidents);
      snapshots.update(previewRevision(date,simulated,index===0 ? queued?.token : JSON.stringify(queued?.proposal)));
      if (queued) tx.update(cityEvents).set({approved:1}).where(eq(cityEvents.gameDate,queued.gameDate)).run();
      const weather = !previewOnly && simulated.days > 0 ? weatherForAdvance(target,randomInt(100)) : undefined;
      tx.update(city).set({
        seasonOverride: simulated.days > 0 ? null : cityRow.seasonOverride,
        nightMode: simulated.days > 0 ? 0 : cityRow.nightMode,
        plotState: simulated.city.plotState, palisadeLevel: simulated.city.palisadeLevel, currentDate: target, gold: simulated.city.gold, materials: simulated.city.materials,
        foodShortage: simulated.city.foodShortage, debtDays: simulated.city.debtDays, lastPatrol: simulated.city.lastPatrol,
        food: simulated.city.food, experienceThroughDate: simulated.city.experienceThroughDate,
      }).where(eq(city.id, 1)).run();
      const fmt = (n: number) => `${n >= 0 ? "+" : ""}${n}`;
      const record = (date: string, type: string, description: string) => tx.insert(townRecords).values({ gameDate: date, realTs: new Date().toISOString(), type, description }).run();
      for (const {date,net,percent} of simulated.reports) {
        const note = percent<100 ? ` (production: ${percent}%)` : "";
        record(date,"time_advance",`Morning report${note}. Net: ${fmt(net[0])} gold, ${fmt(net[1])} materials, ${fmt(net[2])} food.`);
      }
      for (const discovery of simulated.discoveries) record(discovery.date, "trait", discovery.description);
      for (const completion of simulated.completed) {
        if (completion.id === PALISADE_PROJECT) {
          tx.delete(buildings).where(eq(buildings.id, PALISADE_PROJECT)).run();
        } else if (!completion.id.startsWith("plot-")) {
          const building = simulated.buildings.find((b) => b.id === completion.id)!;
          tx.update(buildings).set(building).where(eq(buildings.id, building.id)).run();
        }
        record(completion.date, "upgrade", `${completion.name} construction complete — now ${completion.level}.`);
      }
      for (const citizen of simulated.citizens) {
        const before = originalCitizens.find((c) => c.id === citizen.id)!;
        if (citizen.buildingId === before.buildingId && citizen.offDuty === before.offDuty && citizen.status === before.status && citizen.traits === before.traits && citizen.practiceCredits === before.practiceCredits && !TRADES.some((trade) => citizen[trade.field] !== before[trade.field] || citizen[trade.idleField] !== before[trade.idleField])) continue;
        tx.update(citizens).set({ ...trainingStateOf(citizen), offDuty: citizen.offDuty, status: citizen.status, buildingId: citizen.buildingId, traits: citizen.traits, practiceCredits: citizen.practiceCredits }).where(eq(citizens.id, citizen.id)).run();
        for (const trade of TRADES) {
          const level = tradeLevel(citizen[trade.field]);
          if (level.name !== tradeLevel(before[trade.field]).name) record(target, "experience", `${citizen.firstName} ${citizen.lastName} is now ${level.name} in ${trade.name} (${citizen[trade.field]} days).`);
        }
      }
      if (simulated.accidents.length) {
        syncPopulation(tx);
        const affected = new Set(simulated.accidents.map(a => a.buildingId));
        const sites = simulated.buildings.filter(b => affected.has(b.id));
        for (const { id, workers, notableWorkers } of withWorkforce(sites, simulated.citizens, cityRow.professionsEnabled === 1)) {
          tx.update(buildings).set({ workers, notableWorkers }).where(eq(buildings.id, id)).run();
        }
        for (const accident of simulated.accidents) {
          if (!accident.concealed) record(accident.date, "population", `${accident.name} was injured in a workplace accident.`);
        }
      }
      const event = today?.approved ? {
        gameDate:today.gameDate, pl:eventDescription(today.proposal,true), en:eventDescription(today.proposal,false)
      } : undefined;
      if(simulated.lastDay) journal.push({date,weather,event,output:{
        ...simulated.lastDay,
        net:[simulated.city.gold-before.gold,simulated.city.materials-before.materials,simulated.city.food-before.food],
      }});
      date=target;
    } while(date<newDate);
    const fingerprint=snapshots.copy().digest("hex");
    const delta=(value:number)=>Math.round(value*10000)/10000;
    const totals={gold:delta(simulated.city.gold-start.gold),materials:delta(simulated.city.materials-start.materials),
      food:delta(simulated.city.food-start.food),days:journal.length};
    if(previewOnly) throw new Rollback(NextResponse.json({
      revision:fingerprint,newDate,firstDayProduction,...totals,rates,lost:summarize(journal)?.lost,foodShortage:simulated.city.foodShortage,
      debtDays:simulated.city.debtDays,completed,rested,accidents,current:firstEvent,
      planId:review ? savePlan(true) : undefined,events:journal.flatMap(d=>d.event?[d.event]:[]),
    }));
    if(revision!==undefined && revision!==fingerprint) throw new Rollback(stale());
    const last=journal.at(-1);
    if(last?.weather) tx.update(city).set({weather:last.weather}).where(eq(city.id,1)).run();
    return {previousDate:start.currentDate, event:journal.length===1 ? last?.event : undefined,
      weather:last?.weather, output:summarize(journal), journal, ok:true,...totals};
  });
  if (!result) return NextResponse.json({ error: "New date must be after the current in-game date." }, { status: 400 });
  const { output, event, weather, previousDate, journal, ...response } = result;
  emitCityUpdate(output ? { date: newDate, previousDate, output, event, weather, journal:journal.length>1 ? journal : undefined } : undefined);
  return NextResponse.json(response);
}
