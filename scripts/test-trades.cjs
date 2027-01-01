/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS hooks isolate TypeScript route tests from campaign data. */
// Run with: node scripts/test-trades.cjs. All writes use an isolated in-memory database.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const Module = require('node:module');
const root = path.resolve(__dirname, '..');
const ts = require('typescript');
const originalLoad = Module._load;
let database, dm = true, events = 0;
Module._load = function (id, parent, main) {
  if (id === './TechTreeOverlay.module.css') return {questLink:'questLink'};
  if (id === './MarketTrading.module.css') return {};
  if (id === './QuestLog.module.css' || id === './CivicEntries.module.css' || id === './CivicFilters.module.css') return {};
  if (id === './PopulationLedger.module.css') return { distribution: 'distribution', histogram: 'histogram' };
  if (id === '@/lib/auth') return { isDmAuthenticated: async () => dm, isPlayerAuthenticated: async () => true };
  if (id === '@/lib/db' || (id === './db' && parent.filename === path.join(root,'lib/lock.ts'))) return { db: database };
  if (id === '@/lib/sseClient') return { usePortraitUrl: () => null, useCityUpdate: () => {} };
  if (id === '@/lib/sse') return { ...require('../lib/sse'), emitCityUpdate: notice => {events++; require("../lib/sse").emitCityUpdate(notice);} };
  if (id.startsWith('@/')) id = path.join(root, id.slice(2));
  return originalLoad.call(this, id, parent, main);
};
require.extensions['.ts'] = require.extensions['.tsx'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText, filename);
const Database = require('better-sqlite3');
const { drizzle } = require('drizzle-orm/better-sqlite3');
const { getTableConfig } = require('drizzle-orm/sqlite-core');
const { eq } = require('drizzle-orm');
const schema = require('../lib/schema.ts');
const { city, buildings, citizens, citizenParents, citizenSiblings, population, townRecords } = schema;
const sql = new Database(':memory:');
for (const name of ['city', 'buildings', 'citizens', 'population', 'townRecords', 'quests']) {
  const table = getTableConfig(schema[name]);
  sql.exec(`CREATE TABLE "${table.name}" (${table.columns.map(c => `"${c.name}" ${c.getSQLType()}${c.primary ? ' PRIMARY KEY' : ''}`).join(',')})`);
}
for(const statement of fs.readFileSync(path.join(root,'drizzle/migrations/0026_guards_and_family.sql'),'utf8').split('--> statement-breakpoint').slice(1)) sql.exec(statement);
for(const statement of fs.readFileSync(path.join(root,'drizzle/migrations/0028_explicit_siblings.sql'),'utf8').split('--> statement-breakpoint')) sql.exec(statement);
database = drizzle(sql, { schema });
const { citizenRoleLabel, tradeLevel, withWorkforce, experienceOf } = require('../lib/trades.ts');
const { simulateTime } = require('../lib/simulateTime.ts');
const { calculateDailyRates } = require('../lib/resources.ts');
const { BUILDING_BLUEPRINTS, buildingStatusLabel } = require('../lib/game-data.ts');
const timeRoute = require('../app/api/admin/time/route.ts');
const recordsRoute = require('../app/api/records/route.ts');
const familyRoute = require('../app/api/admin/citizens/[id]/relationships/route.ts');
const workplaceRoute = require('../app/api/citizens/route.ts');
const citizenRoute = require('../app/api/admin/citizens/[id]/route.ts');
const {relativesFor} = require('../lib/relationships.ts');
const experienceRoute = require('../app/api/admin/citizens/[id]/experience/route.ts');
const settingsRoute = require('../app/api/admin/settings/route.ts');
const { NextRequest } = require('next/server');
let checks = 0;
function test(name, fn) { fn(); checks++; }
test("Morning calendar marks festivals and season boundaries only when due",()=>{
  const {morningCalendar}=require("../lib/festivals");
  const {harptosToDateStr:date,getPeriodsForYear}=require("../lib/harptos");
  for(const year of [1491,1492]){
    for(const period of getPeriodsForYear(year)){
      const {festival,newSeason}=morningCalendar(date(period.name,1,year));
      assert.equal(festival?.name,period.kind==="festival" ? period.name : undefined);
      if(festival) assert(festival.pl && festival.en);
      assert.equal(!!newSeason,["Ches","Kythorn","Eleint","Nightal"].includes(period.name));
    }
  }
  assert.equal(morningCalendar(date("Eleint",2,1491)).newSeason,null);
  assert.equal(morningCalendar(date("Eleint",2,1491),date("Eleasis",27,1491)).newSeason.pl,"Jesień");
});

test("Weather follows the target Harptos season including festivals",()=>{
  const {weatherForAdvance,forecast}=require("../lib/weather");
  const {harptosToDateStr:date}=require("../lib/harptos");
  assert.equal(forecast(date("Eleasis",30,1491)).days,1);
  assert.equal(forecast(date("Nightal",30,1491)).change,date("Ches",1,1492));
  for(const name of ["Nightal","Hammer","Midwinter","Alturiak"]) {
    assert.equal(weatherForAdvance(date(name,1,1492),99),"snow");
  }
  for(const [name,threshold] of [["Greengrass",35],["Midsummer",15],["Shieldmeet",15],["Eleasis",15],["Highharvestide",45],["The Feast of the Moon",45]]) {
    assert.equal(weatherForAdvance(date(name,1,1492),threshold-1),"rain");
    assert.equal(weatherForAdvance(date(name,1,1492),threshold),"clear");
  }
});
test("Harptos holidays track today, leap years and the new year",()=>{
  const {festivalsFrom,harptosToDateStr:date}=require("../lib/harptos");
  const summer = festivalsFrom(date("Midsummer",1,1492));
  assert.deepEqual(summer.slice(0,2).map(h=>[h.name,h.days]),[["Midsummer",0],["Shieldmeet",1]]);
  assert.equal(festivalsFrom(date("Midsummer",1,1491))[1].name,"Highharvestide");
  const winter=festivalsFrom(date("Nightal",30,1491));
  assert.equal(winter[0].name,"Midwinter");
  assert.equal(winter[0].days,31);
  assert.equal(winter.length,6);
});

const { pickFirstName, pickLastName } = require('../lib/names.ts');
for (const race of require('../lib/traits.ts').RACES) {
  test('Avoid existing surnames for ' + race, () => {
    const people = [];
    const seen = new Set();
    for (let i = 0; i < (race === 'human' ? 800 : 200); i++) {
      const name = pickLastName(race, people);
      assert(name && !seen.has(name));
      seen.add(name);
      people.push({ firstName: '', lastName: ' ' + name.toUpperCase() + ' ' });
    }
  });
  for (const gender of ['male', 'female']) test('Balance first names for ' + race + gender, () => {
    const people = [];
    const seen = new Set();
    for (let i = 0; i < 250; i++) {
      const firstName = pickFirstName(race, gender, people);
      if (seen.has(firstName)) break;
      seen.add(firstName);
      people.push({ firstName, lastName: '' });
    }
    assert(seen.size >= 32 && seen.size < 250);
    assert.equal(pickFirstName(race, gender, [...people, ...people.slice(1)]), people[0].firstName);
  });
}
test('Display time advances to tenths without rounding the audit data', () => {
  const { displayRecord, formatAmount } = require('../lib/resource-display.ts');
  const { resourceChange } = require('../lib/resource-history.ts');
  const record = { type: 'time_advance', description: 'Time advanced 1 day to 2 Hammer 1492. Net: +1.2345 gold, -2.55 materials, +0.0001 food.' };
  assert.equal(displayRecord(record), 'Time advanced 1 day to 2 Hammer 1492. Net: +1.2 gold, −2.6 materials, 0 food.');
  assert.equal(resourceChange(record).delta.gold, 1.2345);
  assert.equal(formatAmount(-0.001, true), '0');
  assert.equal(formatAmount(10), '10');
});
function reset() {
  for (const name of ['citizen_siblings','citizen_parents','city','buildings','citizens','population','town_records']) sql.exec(`DELETE FROM ${name}`);
  database.insert(city).values({ id: 1, plotState: JSON.stringify({base:3,levels:{}}), currentDate: '1492-01-01', gold: 1000, materials: 1000, food: 1000, morale: 0 }).run();
  for (const id of ['fishery','lumberyard','builders_guild','residential','tavern','barracks']) {
    const level = id === 'residential' ? 'level_3' : 'level_1';
    const stats = BUILDING_BLUEPRINTS[id]?.[level];
    database.insert(buildings).values({ id, name: id, level, goldPerDay: stats?.goldPerDay ?? 0, matsPerDay: stats?.matsPerDay ?? 0, foodPerDay: stats?.foodPerDay ?? 0, workers: ['fishery','lumberyard','builders_guild','barracks'].includes(id) ? 1 : 0 }).run();
  }
  const add = (id, extra) => database.insert(citizens).values({ id, firstName: 'Test', lastName: String(id), age: 30, ...extra }).run();
  add(1,{buildingId:'fishery',fishingDays:4}); add(2,{buildingId:'lumberyard',woodcuttingDays:14}); add(3,{buildingId:'builders_guild',constructionDays:29});
  add(4,{role:'notable',buildingId:'fishery'}); add(5,{age:13,buildingId:'fishery'}); add(6,{status:'injured',buildingId:'fishery'}); add(7,{away:1,buildingId:'fishery'}); add(8,{draft:1,buildingId:'fishery'}); add(9,{age:65,buildingId:'fishery'});
  add(10,{buildingId:'barracks',guardDays:4});
  database.update(buildings).set({ notableWorkers: 1 }).where(eq(buildings.id,'fishery')).run();
  database.insert(population).values({id:1,healthy:7,injured:1}).run();
  dm = true;
}
function snapshot() { return {city:database.select().from(city).get(),buildings:database.select().from(buildings).all(),citizens:database.select().from(citizens).all()}; }
function request(url, body, raw = false) { return new NextRequest('http://localhost'+url,{method:'PATCH',headers:{'Content-Type':'application/json'},body:raw?body:JSON.stringify(body)}); }
async function expectStatus(response, status) { assert.equal(response.status,status,JSON.stringify(await response.json())); checks++; }
(async () => {
  test('additive migration preserves an independent production-shaped database',()=>{
    const legacy = new Database(':memory:');
    const added = new Set(['farming_days','crafting_days','farming_idle_days','crafting_idle_days','traits','practice_credits','racial_override','professions_enabled','experience_through_date','construction_days','fishing_days','woodcutting_days','guard_days','construction_idle_days','fishing_idle_days','woodcutting_idle_days','guard_idle_days']);
    for (const name of ['city','citizens']) {
      const config=getTableConfig(schema[name]);
      legacy.exec(`CREATE TABLE "${config.name}" (${config.columns.filter(c=>!added.has(c.name)).map(c=>`"${c.name}" ${c.getSQLType()}${c.primary?' PRIMARY KEY':''}`).join(',')})`);
    }
    legacy.exec("INSERT INTO city (id,current_date,gold) VALUES (1,'1500-04-02',4321); INSERT INTO citizens (id,first_name,last_name,building_id,spouse_id) VALUES (999,'Production','Resident','fishery',1000),(1000,'Production','Spouse',NULL,999);");
    const migration=fs.readFileSync(path.join(root,'drizzle/migrations/0025_citizen_trades.sql'),'utf8');
    legacy.transaction(()=>{for(const statement of migration.split('--> statement-breakpoint')) legacy.exec(statement);})();
    assert.deepEqual(legacy.prepare('SELECT gold,"current_date",professions_enabled FROM city').get(),{gold:4321,current_date:'1500-04-02',professions_enabled:0});
    assert.deepEqual(legacy.prepare('SELECT first_name,building_id,construction_days,fishing_days,woodcutting_days FROM citizens').get(),{first_name:'Production',building_id:'fishery',construction_days:0,fishing_days:0,woodcutting_days:0});
    for(const statement of fs.readFileSync(path.join(root,'drizzle/migrations/0026_guards_and_family.sql'),'utf8').split('--> statement-breakpoint')) legacy.exec(statement);
    for(const statement of fs.readFileSync(path.join(root,'drizzle/migrations/0027_trade_inactivity.sql'),'utf8').split('--> statement-breakpoint')) legacy.exec(statement);
    for(const statement of fs.readFileSync(path.join(root,'drizzle/migrations/0028_explicit_siblings.sql'),'utf8').split('--> statement-breakpoint')) legacy.exec(statement);
    legacy.exec(fs.readFileSync(path.join(root,'drizzle/migrations/0030_citizen_traits.sql'),'utf8'));
    assert.deepEqual(legacy.prepare('SELECT traits,practice_credits,racial_override FROM citizens WHERE id=999').get(),
      {traits:'[]',practice_credits:'{}',racial_override:null});
    assert.equal(legacy.prepare('SELECT count(*) as n FROM citizen_siblings').get().n,0);
    assert.equal(legacy.prepare('SELECT fishing_idle_days FROM citizens').get().fishing_idle_days,0);
    assert.equal(legacy.prepare('SELECT guard_days FROM citizens').get().guard_days,0);
    assert.equal(legacy.prepare('SELECT spouse_id FROM citizens WHERE id=999').get().spouse_id,1000);
    assert.equal(legacy.prepare('SELECT spouse_id FROM citizens WHERE id=1000').get().spouse_id,999);
    assert.equal(legacy.prepare('SELECT count(*) as n FROM citizen_parents').get().n,0);
    legacy.exec("UPDATE citizens SET fishing_days=27,guard_idle_days=3 WHERE id=999");
    legacy.exec(fs.readFileSync(path.join(root,"drizzle/migrations/0032_farming_crafting.sql"),"utf8"));
    assert.deepEqual(legacy.prepare("SELECT fishing_days,guard_idle_days,farming_days,crafting_days,farming_idle_days,crafting_idle_days FROM citizens WHERE id=999").get(),
      {fishing_days:27,guard_idle_days:3,farming_days:0,crafting_days:0,farming_idle_days:0,crafting_idle_days:0});
    legacy.close();
  });
  sql.exec(fs.readFileSync(path.join(root,"drizzle/migrations/0046_city_events.sql"),"utf8").split("--> statement-breakpoint")[1]);
  {
    reset();
    const { rollCitizen, rollTraits } = require("../lib/citizen-batch");
    const { POST } = require("../app/api/admin/citizens/batch/route");
    const submit = rows => POST(request("/api/admin/citizens/batch", rows));
    const rows = Array.from({length: 5}, () => rollCitizen([]));
    const random = Math.random;
    try {
      for (let i=0; i<=3; i++) {
        Math.random = () => (i + .5) / 4;
        rows[i].traits = rollTraits();
        assert.equal(rows[i].traits.length, i);
      }
    } finally { Math.random = random; }
    dm = false;
    await expectStatus(await submit(rows), 401);
    dm = true;
    const before = events;
    await expectStatus(await submit([]), 400);
    await expectStatus(await submit([...rows, {...rows[0], traits:["lazy","hardworking"]}]), 400);
    await expectStatus(await submit(Array(51).fill(rows[0])), 400);
    assert.equal(snapshot().citizens.length, 10);
    await expectStatus(await submit(rows), 200);
    const state = snapshot();
    assert.equal(state.city.population, 14);
    assert.equal(events, before + 1);
    assert.equal(sql.prepare("SELECT count(*) FROM town_records").pluck().get(), 5);
    assert.deepEqual(state.citizens.slice(10).map(c => c.traits), rows.map(c => c.traits.map(id => ({id, revealed:false, days:0}))));
  }
  const eventRoute = require("../app/api/admin/events/route.ts");
  const {eventDeck,drawEvent} = require("../lib/city-events.ts");
  reset();
  dm = false;
  assert.equal((await eventRoute.GET()).status,401);
  assert.equal((await eventRoute.POST(request("/api/admin/events",{}))).status,401);
  dm = true;
  database.update(city).set({nightMode:1,seasonOverride:"Eleint"}).run();
  const streams = await Promise.all([1,2].map(async()=> (await require("../app/api/events/route").GET()).body.getReader()));
  async function sharedNotice() {
    const messages = await Promise.all(streams.map(async reader=>new TextDecoder().decode((await reader.read()).value)));
    assert.equal(messages[0],messages[1]);
    return JSON.parse(messages[0].split("data: ")[1]);
  }
  await expectStatus(await timeRoute.POST(request("/api/admin/time",{newDate:"1492-01-02"})),200);
  const morning = await sharedNotice();
  assert.equal(snapshot().city.nightMode,0);
  assert.equal(snapshot().city.seasonOverride,null);
  assert.equal(snapshot().city.weather,"snow");
  assert.equal(morning.date,"1492-01-02");
  assert.equal(morning.output.net.length,3);
  assert.equal(morning.event,undefined);
  assert.equal(morning.previousDate,"1492-01-01");
  assert.equal(morning.weather,snapshot().city.weather);
  assert.equal(morning.weather,"snow");
  const eventState = async () => (await eventRoute.GET()).json();
  const decision = (action,token) => eventRoute.POST(request("/api/admin/events",{date:"1492-01-02",action,token}));
  if (!(await eventState()).current) await expectStatus(await decision("roll",null),200);
  const pending = (await eventState()).current;
  assert.equal(pending.approved,0);
  assert.equal((await timeRoute.POST(request("/api/admin/time",{newDate:"1492-01-03"}))).status,409);
  const prior = snapshot();
  assert.equal((await decision("discard",pending.token)).status,200);
  assert.deepEqual(snapshot(),prior);
  assert.equal((await decision("approve",pending.token)).status,409);
  const {eventPool}=require("../lib/event-details");
  for (const pool of ["positive","negative"]) {
    const res=await eventRoute.POST(request("/api/admin/events",{date:"1492-01-02",action:"roll",pool,token:null}));
    assert.equal(res.status,200);
    const {current}=await res.json();
    assert.equal(eventPool(current.proposal.key),pool);
    await expectStatus(await decision("discard",current.token),200);
  }
  await expectStatus(await decision("chance",null),200);
  const optional=(await eventState()).current;
  if(optional) await expectStatus(await decision("discard",optional.token),200);
  const {rollAdvanceEvent,quietChance} = require("../lib/city-events");
  assert.equal(quietChance(0,50),50);
  assert.ok(quietChance(-50,50)<50 && quietChance(0,20)<50);
  assert.ok(quietChance(50,50)>50 && quietChance(0,80)>50);
  const quiet = (await eventState()).quiet;
  rollAdvanceEvent(database,quiet-1);
  assert.equal((await eventState()).current,undefined);
  rollAdvanceEvent(database,quiet);
  await expectStatus(await decision("discard",(await eventState()).current.token),200);
  database.update(citizens).set({buildingId:"builders_guild"}).where(eq(citizens.id,2)).run();
  database.update(city).set({professionsEnabled:1}).run();
  database.update(buildings).set({upgradeEndDate:"1492-01-08"}).where(eq(buildings.id,"tavern")).run();
  const deck = eventDeck(database);
  test("family proposals recheck kinship and create reciprocal links only once",()=>{
    const {decideEvent}=require("../lib/city-events.ts");
    sql.exec("SAVEPOINT family_events");
    try {
      database.update(citizens).set({away:1}).run();
      const [a,b]=database.insert(citizens).values([
        {firstName:"Ada",lastName:"Vale",gender:"female",age:25},
        {firstName:"Ren",lastName:"Lake",gender:"male",age:26},
      ]).returning().all();
      function propose(key) {
        const {town,options}=eventDeck(database);
        const proposal=drawEvent(options.filter(o=>o.key===key));
        database.insert(schema.cityEvents).values({gameDate:town.currentDate,proposal,token:key}).run();
        return ()=>decideEvent(database,"approve",key,town.currentDate) && require("../lib/city-events.ts").applyEvent(database,proposal);
      }
      const {familyPairs}=require("../lib/family-events");
      for(const gender of ["male","female"]) {
        assert.equal(familyPairs([{...a,gender},{...b,gender}],[],[]).weddings.length,1);
      }
      const marry=propose("wedding");
      database.insert(citizenSiblings).values({firstId:a.id,secondId:b.id}).run();
      assert.equal(marry(),false);
      database.delete(citizenSiblings).where(eq(citizenSiblings.firstId,a.id)).run();
      assert.equal(marry(),true);
      assert.deepEqual(snapshot().citizens.slice(-2).map(c=>[c.spouseId,c.offDuty]),[[b.id,0],[a.id,0]]);
      database.update(city).set({currentDate:"1492-01-03"}).run();
      const before=snapshot().citizens.length;
      const birth=propose("birth");
      assert.equal(snapshot().citizens.length,before);
      assert.equal(birth(),true);
      assert.equal(birth(),false);
      const after=snapshot();
      const child=after.citizens.at(-1);
      assert.equal(after.citizens.length,before+1);
      assert.equal(after.city.population,after.citizens.filter(c=>!c.draft && c.status!=="dead").length);
      assert.equal(child.age,0);
      assert.deepEqual(database.select().from(citizenParents).where(eq(citizenParents.childId,child.id)).all().map(r=>r.parentId),[a.id,b.id]);
      const record=database.select().from(townRecords).all().at(-1);
      assert(record.descriptionPl.includes(child.firstName) && record.description.includes(child.firstName));
    } finally { sql.exec("ROLLBACK TO family_events; RELEASE family_events"); }
  });
  const fight = drawEvent(deck.options.filter(o=>o.key==="brawl"));
  database.insert(schema.cityEvents).values({gameDate:"1492-01-02",token:"fight",proposal:fight}).run();
  assert.equal((await decision("approve","fight")).status,200);
  assert.equal((await eventState()).current.approved,2);
  const eventCount = ()=>database.select().from(townRecords).all().filter(r=>r.type==="event").length;
  const beforeFight = eventCount();
  sql.exec("SAVEPOINT manual_event");
  try {
    database.update(schema.cityEvents).set({approved:0}).where(eq(schema.cityEvents.token,"fight")).run();
    await expectStatus(await decision("resolve","fight"),200);
    assert.equal((await sharedNotice()).output,undefined);
    assert.equal(eventCount(), beforeFight+1);
    assert.equal(snapshot().city.currentDate,"1492-01-02");
    assert.equal(snapshot().citizens.filter(c=>c.offDuty).length,2);
    assert.equal((await decision("resolve","fight")).status,409);
    const preview = await (await timeRoute.GET(request("/api/admin/time?newDate=1492-01-03"))).json();
    await expectStatus(await timeRoute.POST(request("/api/admin/time",{newDate:"1492-01-03",revision:preview.revision})),200);
    assert.equal(eventCount(),beforeFight+1);
    assert.ok((await sharedNotice()).event.pl.includes(fight.title.pl));
  } finally { sql.exec("ROLLBACK TO manual_event; RELEASE manual_event"); }
  const staged = await (await timeRoute.GET(request("/api/admin/time?newDate=1492-01-03"))).json();
  assert.equal(staged.current.token,"fight");
  await expectStatus(await timeRoute.POST(request("/api/admin/time",{newDate:"1492-01-03",revision:"stale"})),409);
  assert.equal(eventCount(),beforeFight);
  assert(!snapshot().citizens.some(c=>c.offDuty));
  assert.equal((await decision("approve","fight")).status,409);
  test("brawling builders miss one shift, retain their posts and resume on day two",()=>{
    const state = snapshot();
    for(const c of state.citizens) if(fight.people.some(p=>p.id===c.id)) c.offDuty=1;
    const builders = state.citizens.filter(c=>c.offDuty);
    assert.deepEqual(builders.map(c=>c.id),[2,3]);
    assert.equal(withWorkforce(state.buildings,state.citizens,true).find(b=>b.id==="builders_guild").workers,0);
    const next = simulateTime(state,"1492-01-03");
    const back = next.citizens.find(c=>c.id===3);
    assert.equal(back.offDuty,0);
    assert.equal(back.buildingId,"builders_guild");
    assert.equal(back.constructionDays,builders[1].constructionDays);
    assert.equal(simulateTime(state,"1492-01-04").citizens.find(c=>c.id===3).constructionDays,back.constructionDays+1);
  });
  await expectStatus(await timeRoute.POST(request("/api/admin/time",{newDate:"1492-01-03",revision:staged.revision})),200);
  assert.equal(eventCount(),beforeFight+1);
  const news = await sharedNotice();
  assert.ok(news.event.pl.includes(fight.title.pl) && news.event.en.includes(fight.title.en));
  assert.equal(news.date,"1492-01-03");
  assert.ok(news.output);
  // Force a successful chance roll for both remaining days, with opposite DM decisions.
  sql.exec("SAVEPOINT report_period");
  const crypto=require("node:crypto");
  const randomInt=crypto.randomInt;
  try {
    crypto.randomInt=max=>max===100?99:0;
    const before=JSON.stringify(snapshot());
    const body={newDate:"1492-01-06",firstDayProduction:50};
    const post=async data=>timeRoute.POST(request("/api/admin/time",{...body,...data}));
    const review=async data=>{
      const response=await post({reviewDays:true,...data});
      assert.equal(response.status,200);
      return response.json();
    };
    const offer=await review({});
    assert.equal(offer.date,"1492-01-04");
    const next=await review({planId:offer.planId,decision:"approve"});
    assert.equal(next.date,"1492-01-05");
    const final=await review({planId:next.planId,decision:"discard"});
    assert.equal(final.events.length,1);
    assert.equal(JSON.stringify(snapshot()),before);
    assert.equal(eventCount(),beforeFight+1);
    assert.equal((await post({planId:final.planId,revision:"stale"})).status,409);
    assert.equal(JSON.stringify(snapshot()),before);
    const committed=await post({planId:final.planId,revision:final.revision});
    assert.equal(committed.status,200);
    const report=await sharedNotice();
    assert.deepEqual(report.journal.map(d=>d.output.percent),[50,100,100]);
    assert.deepEqual(report.journal.map(d=>!!d.event),[false,true,false]);
    assert.equal(report.journal[1].event.pl,final.events[0].pl);
    assert.equal(eventCount(),beforeFight+2);
    for(const [i,key] of ["gold","materials","food"].entries()){
      assert(Math.abs(report.output.net[i]-final[key])<.00001);
      assert.equal(report.output.gross[i],report.journal.reduce((n,d)=>n+d.output.gross[i],0));
    }
    checks++;
  } finally {
    crypto.randomInt=randomInt;
    sql.exec("ROLLBACK TO report_period; RELEASE report_period");
  }
  await Promise.all(streams.map(reader=>reader.cancel()));
  assert.equal(snapshot().citizens.some(c=>c.offDuty),false);
  assert.equal((await eventState()).current,undefined);
  test("events respect safety, morale and supply, and only approved sales affect the ledger", () => {
    const {decideEvent} = require("../lib/city-events.ts");
    const {resourceChange} = require("../lib/resource-history.ts");
    const date = "1492-01-03";
    database.update(city).set({morale:80,lastPatrol:95}).run();
    const secure = eventDeck(database);
    assert(!secure.options.some(o=>o.key==="strike"));
    database.update(city).set({morale:-80,lastPatrol:0}).run();
    const unsafe = eventDeck(database);
    assert(unsafe.options.some(o=>o.key==="strike"));
    const theft = deck => deck.options.find(o=>o.key==="theft").weight;
    assert(theft(secure)<theft(unsafe));
    const sale = drawEvent(unsafe.options.filter(o=>o.key==="sale"));
    database.insert(schema.cityEvents).values({gameDate:date,token:"sale",proposal:sale}).run();
    database.update(city).set({food:0}).run();
    assert.equal(decideEvent(database,"approve","sale",date),false);
    database.update(city).set({food:100}).run();
    const before = snapshot().city;
    assert.equal(decideEvent(database,"approve","sale",date),true);
    assert.equal(snapshot().city.food,100);
    assert(require("../lib/city-events.ts").applyEvent(database,sale));
    assert.equal(snapshot().city.food,90);
    assert.equal(snapshot().city.gold,before.gold+5);
    const record = database.select().from(townRecords).all().at(-1);
    assert.deepEqual(resourceChange(record).delta,{food:-10,materials:0,gold:5});
    assert(record.descriptionPl.includes("żywności"));
  });
  sql.exec("DELETE FROM city_events");
  const {pl, en} = require('../lib/translate.ts').translate;
  test('Polish labels distinguish groups, individuals, counts and proper names', () => {
    assert.equal(pl('Healthy'), 'Zdrowi');
    assert.equal(pl.individual('Healthy', 'female'), 'Zdrowa');
    assert.equal(pl.individual('Exhausted', 'male'), 'Wyczerpany');
    assert.equal(pl.individual('Rodric Amber', 'male'), 'Rodric Amber');
    assert.equal(pl.noun(6, 'builder'), 'budowniczych');
    assert.equal(pl.age(22), '22 lata');
    assert.equal(pl.age(12), '12 lat');
    assert.equal(pl.race('half-elf'), 'Półelf');
    assert.equal(pl('Temple'), 'Świątynia Lathandera');
    assert.equal(pl('Tower of Talivar'), 'Wieża Talivara');
    assert.equal(pl('+15.8 food/day'), '+15.8 żywności/dzień');
    assert.equal(pl.record('dm_note','At Market'), 'At Market');
    assert.equal(en.noun(6, 'builder'), 'builders');
  });
  reset();
  for (const change of [{description:'A smith.'}, {descriptionPl:'Kowal.'}]) {
    await expectStatus(await citizenRoute.PATCH(request('/api/admin/citizens/4', {
      action:'edit', ...change
    }), {params:Promise.resolve({id:'4'})}), 200);
  }
  test('Saving a Polish description preserves the English version', () => {
    const citizen = snapshot().citizens.find(c => c.id === 4);
    assert.equal(pl.description(citizen), 'Kowal.');
    assert.equal(en.description(citizen), 'A smith.');
    assert.equal(pl.description({description:'Original'}), 'Original');
  });
  // The admin race selector and PATCH endpoint must support the same choices.
  reset();
  const editRace = race => citizenRoute.PATCH(request('/api/admin/citizens/1', {
    action: 'edit', firstName: 'Brin', lastName: 'Willowbrew', race,
  }), { params: Promise.resolve({id:'1'}) });
  for (const race of require('../lib/traits.ts').RACES) {
    await expectStatus(await editRace(race), 200);
    const saved = (await (await workplaceRoute.GET()).json()).citizens.find(c => c.id === 1);
    assert.deepEqual([saved.firstName, saved.lastName, saved.race], ['Brin', 'Willowbrew', race]);
  }
  const beforeInvalidRace = snapshot();
  await expectStatus(await editRace('invalid'), 400);
  assert.deepEqual(snapshot(), beforeInvalidRace);

  reset();
  test('exhaustion scales individual output after training, preserving wages and other workers', () => {
    const state = snapshot();
    const fish = {...state.buildings.find(b => b.id === 'fishery'), foodPerWorker:20, foodPerDay:0};
    const worker = state.citizens.find(c => c.id === 1);
    const notable = state.citizens.find(c => c.id === 4);
    const tired = c => ({...c, status:'exhausted'});
    const rates = crew => calculateDailyRates(withWorkforce([fish], crew, true),0,0,0,-20,50,0);
    const full = rates([worker]);
    assert(full.food > 0);
    assert.equal(rates([tired(worker)]).food, full.food / 4);
    assert.equal(rates([tired(worker)]).wages, full.wages);
    assert.equal(rates([tired(notable)]).food, rates([notable]).food / 4);
    assert.equal(rates([tired(worker), notable]).foodFromWorkers, full.foodFromWorkers / 4 + rates([notable]).foodFromWorkers);
  });
  {
    const exhaust = id => citizenRoute.PATCH(request('/api/admin/citizens/'+id, {
      action:'set_status', status:'exhausted'
    }), {params:Promise.resolve({id:String(id)})});
    const resident = () => snapshot().citizens.find(c => c.id === 1);
    dm = false;
    await expectStatus(await exhaust(1),401);
    dm = true;
    await expectStatus(await exhaust(6),409);
    await expectStatus(await exhaust(1),200);
    assert.equal(resident().buildingId,'fishery');
    assert.equal(snapshot().buildings.find(b => b.id === 'fishery').workers,1);
    dm = false;
    const listed = await (await workplaceRoute.GET()).json();
    assert.equal(listed.stats.exhausted,1);
    assert.equal(listed.citizens.find(c => c.id === 1).status,'exhausted');
    dm = true;
    await expectStatus(await advance('1492-01-03'),200);
    assert.equal(resident().status,'exhausted');
    await expectStatus(await workplaceRoute.PATCH(request('/api/citizens',{citizenId:1,buildingId:null})),200);
    assert.equal(simulateTime(snapshot(),'1492-01-03').citizens.find(c => c.id === 1).status,'exhausted');
    const preview = await timeRoute.GET(new NextRequest('http://localhost/api/admin/time?newDate=1492-01-04'));
    assert.deepEqual((await preview.json()).rested, ['Test 1']);
    assert.equal(resident().status,'exhausted');
    await expectStatus(await timeRoute.POST(request('/api/admin/time',{newDate:'1492-01-04',firstDayProduction:0})),200);
    assert.equal(resident().status,'healthy');
  }

  reset();
  dm = false;
  await expectStatus(await settingsRoute.PATCH(request('/api/admin/settings', { weather: 'rain' })), 401);
  dm = true;
  await expectStatus(await settingsRoute.PATCH(request('/api/admin/settings', { weather: 'fog' })), 400);
  const beforeWeather = snapshot().city;
  await expectStatus(await settingsRoute.PATCH(request('/api/admin/settings', {seasonOverride:'invalid'})),400);
  for (const seasonOverride of ['Ches','Kythorn','Eleint','Nightal',null]) {
    await expectStatus(await settingsRoute.PATCH(request('/api/admin/settings', {seasonOverride})),200);
    assert.equal(snapshot().city.seasonOverride,seasonOverride);
  }
  for (const weather of ['rain', 'snow', 'storm', 'clear']) {
    await expectStatus(await settingsRoute.PATCH(request('/api/admin/settings', { weather })), 200);
    assert.equal((await (await settingsRoute.GET()).json()).weather, weather);
    assert.deepEqual(snapshot().city, { ...beforeWeather, weather });
  }

  for(const mode of ["hidden","concealed","visible"]){
    await expectStatus(await settingsRoute.PATCH(request('/api/admin/settings',{visibility:{id:"tavern",mode}})),200);
    const settings=await (await settingsRoute.GET()).json();
    assert.equal(settings.hiddenBuildings.includes("tavern"),mode==="hidden");
    assert.equal(settings.concealedBuildings.includes("tavern"),mode==="concealed");
  }

  // The game view respects the city lock even with an active DM session.
  reset();
  const changeWorkplace = buildingId => workplaceRoute.PATCH(request('/api/citizens', { citizenId: 1, buildingId }));
  await expectStatus(await settingsRoute.PATCH(request('/api/admin/settings', { locked: true })), 200);
  const lockedSnapshot = snapshot();
  for (dm of [false, true]) {
    assert.equal((await (await workplaceRoute.GET()).json()).assignment.locked, true);
    await expectStatus(await changeWorkplace('lumberyard'), 423);
    await expectStatus(await changeWorkplace(null), 423);
    assert.deepEqual(snapshot(), lockedSnapshot);
  }
  await expectStatus(await settingsRoute.PATCH(request('/api/admin/settings', { locked: false })), 200);
  dm = false;
  assert.equal((await (await workplaceRoute.GET()).json()).assignment.locked, false);
  await expectStatus(await changeWorkplace(null), 200);
  await expectStatus(await changeWorkplace('fishery'), 200);

  reset();
  test('tier thresholds',()=>{ for(const [days,eff] of [[0,.9],[4,.9],[5,1],[14,1],[15,1.05],[29,1.05],[30,1.1],[59,1.1],[60,1.15],[10000,1.15]]) assert.equal(tradeLevel(days).efficiency,eff); });
  test('disabled leaves output unchanged',()=>{
    const state=snapshot(); const adjusted=withWorkforce(state.buildings,state.citizens,false);
    assert.deepEqual(calculateDailyRates(adjusted,8),calculateDailyRates(state.buildings,8));
    assert.equal(simulateTime(state,'1492-01-04').citizens[0].fishingDays,4);
  });
  test('legacy fractional production keeps one decimal until trades are enabled',()=>{
    const state=snapshot();const fish=state.buildings.find(b=>b.id==='fishery');fish.goldPerDay=.11;
    const legacy=calculateDailyRates(withWorkforce([fish],state.citizens,false),0,0,0,-40);
    const precise=calculateDailyRates(withWorkforce([fish],state.citizens,true),0,0,0,-40);
    assert.equal(legacy.gold,-.9);assert.equal(precise.gold,-.934);
  });
  database.update(city).set({professionsEnabled:1}).run();
  test('worker bonuses do not change wages or notable contribution',()=>{
    const state=snapshot();const fish=withWorkforce(state.buildings,state.citizens,true).find(b=>b.id==='fishery');
    assert.equal(fish.workers,1); assert.equal(fish.notableWorkers,1);assert.equal(fish.effectiveWorkers,.9);
    const rates=calculateDailyRates([fish],0);assert.equal(rates.wages,1);assert.equal(rates.foodFromWorkers,5.7);
  });
  test('every efficiency tier scales only the individual output',()=>{
    const state=snapshot();
    for (const [days,multiplier] of [[0,.9],[5,1],[15,1.05],[30,1.1],[60,1.15]]) {
      state.citizens[0].fishingDays=days;
      const fish=withWorkforce(state.buildings,state.citizens,true).find(b=>b.id==='fishery');
      const rates=calculateDailyRates([fish],0);
      assert.equal(rates.foodFromWorkers,Math.round((3*multiplier+3)*10000)/10000);
      assert.equal(rates.wages,1);
    }
  });
  test('advance crosses tiers after a day of work; absent, injured, child, elder, draft and notable gain no XP',()=>{
    const result=simulateTime(snapshot(),'1492-01-03');
    assert.equal(result.citizens.find(c=>c.id===1).fishingDays,6); assert.equal(result.citizens.find(c=>c.id===2).woodcuttingDays,16);
    assert.equal(result.citizens.find(c=>c.id===3).constructionDays,29);
    for(const c of result.citizens.filter(c=>c.id>=4)) assert.equal(c.fishingDays,0);
  });
  test('guard duty trains at barracks and pauses when unable to serve',()=>{
    const state=snapshot();
    const result=simulateTime(state,'1492-01-03');
    assert.equal(result.citizens.find(c=>c.id===10).guardDays,6);
    assert.equal(withWorkforce(state.buildings,state.citizens,true).find(b=>b.id==='barracks').effectiveWorkers,.9);
    for (const change of [{status:'injured'},{away:1},{draft:1},{age:13},{age:65},{role:'notable'}]) {
      const altered=structuredClone(state);Object.assign(altered.citizens.find(c=>c.id===10),change);
      assert.equal(simulateTime(altered,'1492-01-03').citizens.find(c=>c.id===10).guardDays,4);
    }
    state.buildings.find(b=>b.id==='barracks').level='ruined';
    assert.equal(simulateTime(state,'1492-01-03').citizens.find(c=>c.id===10).guardDays,4);
    state.buildings.find(b=>b.id==='barracks').level='level_1';state.city.professionsEnabled=0;
    assert.equal(simulateTime(state,'1492-01-03').citizens.find(c=>c.id===10).guardDays,4);
  });
  test('long advance equals daily advances',()=>{
    const initial=snapshot();const long=simulateTime(initial,'1492-01-21');let state=initial;
    for(let i=2;i<=21;i++){const result=simulateTime(state,`1492-01-${String(i).padStart(2,'0')}`);state={city:result.city,buildings:result.buildings,citizens:result.citizens};}
    assert.deepEqual(long.city,state.city);assert.deepEqual(long.citizens,state.citizens);
  });
  database.update(buildings).set({upgradeEndDate:'1492-01-03',upgradePrevLevel:'level_1'}).where(eq(buildings.id,'tavern')).run();
  test('builders train only while building and completion enables subsequent production',()=>{
    const result=simulateTime(snapshot(),'1492-01-06');assert.equal(result.citizens.find(c=>c.id===3).constructionDays,31);
    assert.equal(result.completed.length,1);assert.equal(result.completed[0].date,'1492-01-03');assert.equal(result.buildings.find(b=>b.id==='tavern').level,'level_2');
  });
  test('hidden and ruined workplaces never train',()=>{
    const state=snapshot();state.city.hiddenBuildings='["fishery"]';state.buildings.find(b=>b.id==='lumberyard').level='ruined';
    const result=simulateTime(state,'1492-01-10');assert.equal(result.citizens[0].fishingDays,3);assert.equal(result.citizens[1].woodcuttingDays,13);
  });
  test('rewinding and replaying dates cannot farm experience',()=>{
    const first=simulateTime(snapshot(),'1492-01-10');const rewind=simulateTime(first,'1492-01-01');const replay=simulateTime(rewind,'1492-01-10');
    assert.deepEqual(first.citizens,replay.citizens);assert.equal(replay.city.experienceThroughDate,'1492-01-10');
  });
  const c=snapshot().citizens[0]; const expected=experienceOf(c);const experience={constructionDays:18,fishingDays:5,woodcuttingDays:0,guardDays:0,farmingDays:10,craftingDays:15};
  dm=false;await expectStatus(await experienceRoute.PATCH(request('/api/admin/citizens/1/experience',{experience,expectedExperience:expected}),{params:Promise.resolve({id:'1'})}),401);dm=true;
  await expectStatus(await experienceRoute.PATCH(request('/api/admin/citizens/1/experience',{experience:{...experience,fishingDays:-1},expectedExperience:expected}),{params:Promise.resolve({id:'1'})}),400);
  await expectStatus(await experienceRoute.PATCH(request('/api/admin/citizens/1/experience',{experience:{...experience,fishingDays:1.5},expectedExperience:expected}),{params:Promise.resolve({id:'1'})}),400);
  await expectStatus(await experienceRoute.PATCH(request('/api/admin/citizens/1/experience',{experience,expectedExperience:expected}),{params:Promise.resolve({id:'999'})}),404);
  await expectStatus(await experienceRoute.PATCH(request('/api/admin/citizens/1/experience',{experience,expectedExperience:expected}),{params:Promise.resolve({id:'1'})}),200);
  await expectStatus(await experienceRoute.PATCH(request('/api/admin/citizens/1/experience',{experience,expectedExperience:expected}),{params:Promise.resolve({id:'1'})}),409);
  assert(database.select().from(townRecords).all().some(r=>r.description.includes('DM adjusted experience')));
  database.update(citizens).set({status:'injured'}).where(eq(citizens.id,1)).run();
  await expectStatus(await experienceRoute.PATCH(request('/api/admin/citizens/1/experience',{experience:{...experience,constructionDays:30},expectedExperience:experience}),{params:Promise.resolve({id:'1'})}),200);
  await expectStatus(await settingsRoute.PATCH(request('/api/admin/settings',{professionsEnabled:false})),200);
  assert.equal(snapshot().city.professionsEnabled,0);
  await expectStatus(await settingsRoute.PATCH(request('/api/admin/settings',{professionsEnabled:'yes'})),400);
  await expectStatus(await settingsRoute.PATCH(request('/api/admin/settings',{professionsEnabled:true})),200);
  assert.equal(snapshot().city.experienceThroughDate,'1492-01-01');
  const preview=await (await timeRoute.GET(new NextRequest('http://localhost/api/admin/time?newDate=1492-01-06'))).json();
  const before=JSON.stringify(snapshot());
  await timeRoute.GET(new NextRequest('http://localhost/api/admin/time?newDate=1492-01-06'));assert.equal(JSON.stringify(snapshot()),before);
  const advanced=await (await timeRoute.POST(new NextRequest('http://localhost/api/admin/time',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({newDate:'1492-01-06'})}))).json();
  for(const field of ['gold','materials','food','days']) assert.equal(advanced[field],preview[field]);checks++;
  await expectStatus(await timeRoute.GET(new NextRequest('http://localhost/api/admin/time?newDate=1492-02-31')),400);
  dm=false;
  const publicRecords=await (await recordsRoute.GET()).json();
  assert(!publicRecords.records.some(r=>r.type==='experience'));checks++;
  await expectStatus(await settingsRoute.PATCH(request('/api/admin/settings',{professionsEnabled:true})),401);
  await expectStatus(await timeRoute.GET(new NextRequest('http://localhost/api/admin/time?newDate=1492-01-07')),401);
  reset();
  const getFamily=async(id)=>(await familyRoute.GET(new NextRequest('http://localhost/api/admin/citizens/'+id+'/relationships'),{params:Promise.resolve({id:String(id)})})).json();
  async function saveFamily(id,changes,status=200,revisionOverride) {
    const current=await getFamily(id);
    return expectStatus(await familyRoute.PATCH(request('/api/admin/citizens/'+id+'/relationships',{family:{...current.family,...changes},revision:revisionOverride??current.revision}),{params:Promise.resolve({id:String(id)})}),status);
  }
  await saveFamily(1,{spouseId:2});
  assert.equal((await getFamily(2)).family.spouseId,1);
  await saveFamily(3,{spouseId:2},409);
  await saveFamily(1,{spouseId:1},400);
  await saveFamily(2,{spouseId:null});assert.equal((await getFamily(1)).family.spouseId,null);
  await saveFamily(1,{spouseId:2});await saveFamily(1,{spouseId:3});assert.equal((await getFamily(2)).family.spouseId,null);assert.equal((await getFamily(3)).family.spouseId,1);
  const stale=(await getFamily(1)).revision;await saveFamily(3,{spouseId:null});await saveFamily(1,{spouseId:2},409,stale);
  await saveFamily(1,{childIds:[2,3]});
  assert.deepEqual((await getFamily(2)).family.parentIds,[1]);
  await saveFamily(2,{parentIds:[1,4]});await saveFamily(3,{parentIds:[1,4]});
  const familyCitizens=snapshot().citizens;
  let parentage=database.select().from(citizenParents).all();
  assert.equal(relativesFor(2,familyCitizens,parentage,true).filter(r=>r.relationship==='sibling'&&r.id===3).length,1);checks++;
  await saveFamily(1,{parentIds:[2]},400);
  await saveFamily(1,{parentIds:[1]},400);
  await saveFamily(1,{parentIds:[999]},400);
  await saveFamily(1,{parentIds:[4,4]},400);
  assert.deepEqual((await getFamily(1)).family.childIds,[2,3]);
  const parentageBeforeSiblings=database.select().from(citizenParents).orderBy(citizenParents.parentId,citizenParents.childId).all();
  await saveFamily(2,{siblingIds:[9]});
  assert.deepEqual((await getFamily(9)).family.siblingIds,[2]);
  assert.deepEqual(database.select().from(citizenParents).orderBy(citizenParents.parentId,citizenParents.childId).all(),parentageBeforeSiblings);
  assert(database.select().from(citizenSiblings).all().some(r=>r.firstId===2&&r.secondId===9));
  const siblingRevision=(await getFamily(2)).revision;
  await saveFamily(9,{siblingIds:[]});assert.deepEqual((await getFamily(2)).family.siblingIds,[]);
  await saveFamily(2,{siblingIds:[9]},409,siblingRevision);
  await saveFamily(2,{siblingIds:[2]},400);
  await saveFamily(2,{siblingIds:[999]},400);
  await saveFamily(2,{siblingIds:[9,9]},400);
  await saveFamily(2,{siblingIds:[3]});
  assert.equal(relativesFor(2,snapshot().citizens,database.select().from(citizenParents).all(),true,database.select().from(citizenSiblings).all()).filter(r=>r.relationship==='sibling'&&r.id===3).length,1);checks++;
  await saveFamily(2,{siblingIds:[]});
  assert.equal(relativesFor(2,snapshot().citizens,database.select().from(citizenParents).all(),true,database.select().from(citizenSiblings).all()).filter(r=>r.relationship==='sibling'&&r.id===3).length,1);checks++;
  const oldClient=await getFamily(10);const {siblingIds:ignoredSiblings,...oldFamily}=oldClient.family;assert.deepEqual(ignoredSiblings,[]);
  await expectStatus(await familyRoute.PATCH(request('/api/admin/citizens/10/relationships',{family:oldFamily,revision:oldClient.revision}),{params:Promise.resolve({id:'10'})}),200);
  await saveFamily(1,{siblingIds:[9]});await saveFamily(3,{siblingIds:[10]});
  await saveFamily(1,{spouseId:5});
  const familyBefore=database.select().from(citizenParents).all();
  await expectStatus(await citizenRoute.DELETE(new NextRequest('http://localhost/api/admin/citizens/1',{method:'DELETE'}),{params:Promise.resolve({id:'1'})}),200);
  assert.equal((await getFamily(5)).family.spouseId,null);
  parentage=database.select().from(citizenParents).all();
  assert(!parentage.some(r=>r.parentId===1||r.childId===1));assert(parentage.some(r=>r.parentId===4&&r.childId===2));
  assert(familyBefore.length>parentage.length);
  const siblingLinks=database.select().from(citizenSiblings).all();assert(!siblingLinks.some(r=>r.firstId===1||r.secondId===1));assert(siblingLinks.some(r=>r.firstId===3&&r.secondId===10));
  // Public profiles must not disclose draft parents, implied siblings via hidden parents, or concealed names.
  const visible=snapshot().citizens.filter(c=>!c.draft);
  const hiddenLinks=[{parentId:8,childId:2},{parentId:8,childId:9}];
  assert.equal(relativesFor(2,visible,hiddenLinks,false).length,0);
  const publicPeople=visible.map(c=>c.id===3?{...c,concealed:1}:c);
  const concealedParent=relativesFor(2,publicPeople,[{parentId:3,childId:2}],false)[0];
  assert.equal(concealedParent.name,'???');assert.equal(concealedParent.label,'Parent');
  assert.equal(relativesFor(3,publicPeople,[{parentId:3,childId:2}],false).length,0);checks++;
  assert.equal(relativesFor(2,visible,[],false,[{firstId:2,secondId:8}]).length,0);
  const hiddenSibling=relativesFor(2,publicPeople,[],false,[{firstId:2,secondId:3}])[0];assert.equal(hiddenSibling.name,'???');assert.equal(hiddenSibling.label,'Sibling');
  const sisters=publicPeople.map(c=>c.id===3?{...c,gender:'female',concealed:0}:c);assert.equal(relativesFor(2,sisters,[],false,[{firstId:2,secondId:3}])[0].label,'Sister');checks++;

  dm=false;
  await expectStatus(await familyRoute.GET(new NextRequest('http://localhost/api/admin/citizens/2/relationships'),{params:Promise.resolve({id:'2'})}),401);
  await expectStatus(await familyRoute.PATCH(request('/api/admin/citizens/2/relationships',{family:{spouseId:null,parentIds:[],childIds:[]},revision:''}),{params:Promise.resolve({id:'2'})}),401);
  const records=await(await recordsRoute.GET()).json();assert(!records.records.some(r=>r.type==='relationships'));checks++;
  const React=require('react');const {renderToStaticMarkup}=require('react-dom/server');
  test('buildings and landmarks share the immersive arrow', () => {
    const CityMap = require('../components/map/CityMap.tsx').default;
    const building = snapshot().buildings[0];
    const render = (selectedBuildingId, selectedPoiId) => renderToStaticMarkup(React.createElement(CityMap, {
      buildings: [building], selectedBuildingId, selectedPoiId, palisadeLevel: 0, palisadeMapX: 0, palisadeMapY: 0,
    }));
    const rings = html => (html.match(/box-shadow:0 0 0 2px #d4b460/g) ?? []).length;
    assert.equal(rings(render(null, null)), 0);
    for (const html of [render(building.id, null), render(null, 'idol_island')]) {
      assert.equal(rings(html), 0);
      assert.equal((html.match(/lucide-chevron-down/g) ?? []).length, 1);
    }
  });
  test('map quality progressively removes visual effects and keeps the storm alert', () => {
    const CityMap = require('../components/map/CityMap.tsx').default;
    const render = (graphics, weather = 'rain') => renderToStaticMarkup(React.createElement(CityMap, {
      graphics, weather, season: 'Kythorn', stormActive: true, palisadeBuilding: true,
      buildings: [{ ...snapshot().buildings[0], id: 'fishery', level: 'level_1', workers: 2, upgradeEndDate: null }],
      showWalkers: true, palisadeLevel: 0, palisadeMapX: 0, palisadeMapY: 0,
    }));
    const high = render(), medium = render('Medium'), low = render('Low');
    for (const token of ['tree-crown', 'work-dust', 'cloud-shadows', 'puddle-ring', 'viewBox="-220 -220 440 440"']) {
      assert(high.includes(token), token);
      assert(!medium.includes(token) && !low.includes(token), token);
    }
    for (const token of ['storm-bank', 'chimney-smoke', 'quay-cat', 'bay-gull', 'road-puddles', 'data-weather="rain"']) {
      assert(high.includes(token) && medium.includes(token) && !low.includes(token), token);
    }
    for (const html of [high, medium, low]) {
      assert(html.includes('data-resident="fishery"'));
      assert(html.includes('title="Storm warning"'));
    }
    assert(render('Medium','snow').includes('terrain-snow.webp'));
    assert(!render('Low','snow').includes('terrain-snow.webp'));
  });
  test('seasonal layers are scaled down on medium and skipped on low', () => {
    const CityMap = require('../components/map/CityMap.tsx').default;
    const render = graphics => renderToStaticMarkup(React.createElement(CityMap, {
      graphics, season:'Ches', buildings:[], palisadeLevel:0, palisadeMapX:0, palisadeMapY:0,
    }));
    assert(render('High').includes('width="2700" height="1850"'));
    assert(render('Medium').includes('width="1350" height="925"'));
    assert(!render('Low').includes('data-grove'));
  });
  test('low graphics suppress daytime fire but keep night lighting', () => {
    const CityMap = require('../components/map/CityMap.tsx').default;
    const render = (graphics, nightMode) => renderToStaticMarkup(React.createElement(CityMap, {
      graphics, nightMode, buildings: [{ ...snapshot().buildings[0], id:'settlers_camp', level:'level_1', upgradeEndDate:null }],
      palisadeLevel:0, palisadeMapX:0, palisadeMapY:0,
    }));
    const fire = '/sprites/lights/settlers_camp-level_1-day.png';
    assert(render('Medium',false).includes(fire));
    assert(!render('Low',false).includes(fire));
    assert(render('Low',true).includes('/sprites/lights/settlers_camp-level_1.png'));
  });
  test('construction dust follows daylight at building sites and the palisade', () => {
    const CityMap = require('../components/map/CityMap.tsx').default;
    const building = { ...snapshot().buildings[0], upgradeEndDate: '1491-05-01' };
    const dustCount = nightMode => {
      const html = renderToStaticMarkup(React.createElement(CityMap, {
        buildings: [building], nightMode, palisadeBuilding: true, palisadeLevel: 0, palisadeMapX: 0, palisadeMapY: 0,
      }));
      return (html.match(/class="work-dust /g) ?? []).length;
    };
    assert.equal(dustCount(false), 2);
    assert.equal(dustCount(true), 0);
  });
  test('Idol Island is a map landmark with a description only', () => {
    const { POINTS_OF_INTEREST } = require('../lib/points-of-interest.ts');
    const island = POINTS_OF_INTEREST.find(point => point.id === 'idol_island');
    const renderMapPart = (name, props) => renderToStaticMarkup(React.createElement(
      require('../components/map/' + name + '.tsx').default, props));
    const map = renderMapPart('CityMap', { selectedPoiId: island.id, buildings: [], palisadeLevel: 0, palisadeMapX: 0, palisadeMapY: 0 });
    assert(map.includes(island.name));
    assert(map.includes('aria-expanded="true"'));
    const popup = renderMapPart('LocationModal', { title: island.name, description: island.description, register: 'Point of interest' });
    assert(popup.includes(island.description));
    assert(!popup.includes('Upgrade Cost'));
    assert(!renderMapPart('PalisadeModal', { level: 0 }).includes('Upgrade Cost'));
    assert(renderMapPart('PalisadeModal', { level: 0, buildingMode: true }).includes('Upgrade Cost'));
    assert(!BUILDING_BLUEPRINTS[island.id]);
  });
  const Profile=require('../components/hud/CitizenProfile.tsx').default;
  const html=renderToStaticMarkup(React.createElement(Profile,{citizen:{...snapshot().citizens.find(c=>c.id===2),buildingName:null,spouseName:null,relatives:[]},isDm:true,professionsEnabled:true,constructionName:null,workplaceAvailable:true,onClose:()=>{},onViewCitizen:()=>{}}));
  assert(!html.includes('Edit experience'));assert(!html.includes('Edit relationships'));assert(!html.includes('<form'));assert(html.includes('Guard duty'));assert(html.includes('Trade proficiency radar'));assert(html.includes('Centre is 90 percent'));checks++;
  test("six distinct radar axes, current practice and DM inputs for both new trades",()=>{
    const worker={...snapshot().citizens.find(c=>c.id===2),relatives:[],farmingDays:5,craftingDays:30};
    const editor=require("../components/admin/CitizenExperienceEditor.tsx").default;
    const fields=renderToStaticMarkup(React.createElement(editor,{citizen:worker}));
    assert.equal((fields.match(/type="number"/g)||[]).length,6);
    for(const [buildingId,name] of [["pinchwit_farm","Farming"],["smithy","Crafting"]]){
      const output=renderToStaticMarkup(React.createElement(Profile,{citizen:{...worker,buildingId},professionsEnabled:true,workplaceAvailable:true}));
      assert.equal(new Set([...output.matchAll(/<line [^>]*x2="([^"]+)" y2="([^"]+)"/g)].map(m=>[+m[1],+m[2]].map(Math.round).join(","))).size,6);
      assert(output.includes("Currently practising") && !output.includes("does not train"));
      assert(output.includes(`<h4>${name}</h4>`) && fields.includes(name+" · days"));
    }
  });
  test('roles follow the assigned workplace while preserving titles and non-worker categories',()=>{
    const worker={role:'citizen',race:'human',age:30,status:'healthy',buildingId:'barracks'};
    for(const [buildingId,title] of [['barracks','Guard'],['fishery','Fisher'],['builders_guild','Builder'],['lumberyard','Woodcutter'],[null,'Citizen']]) {
      assert.equal(citizenRoleLabel({...worker,buildingId}),title);
    }
    assert.equal(citizenRoleLabel({...worker,role:'notable',npcRole:'Captain'}),'Captain');
    assert.equal(citizenRoleLabel({...worker,age:10}),'Child');
    assert.equal(citizenRoleLabel({...worker,age:72}),'Elder');
    assert.equal(citizenRoleLabel({...worker,status:'dead'}),'Citizen');
    assert.equal(citizenRoleLabel({...worker,status:'injured'}),'Guard');
    assert.equal(citizenRoleLabel({...worker,role:'homemaker'}),'Homemaker');
  });
  test('profiles use the shared civic frame and hide trades for every unavailable resident',()=>{
    const base={...snapshot().citizens.find(c=>c.id===2),role:'citizen',race:'human',age:30,status:'healthy',away:0,buildingName:null,spouseName:null,relatives:[]};
    const render=(changes)=>renderToStaticMarkup(React.createElement(Profile,{citizen:{...base,...changes},isDm:true,professionsEnabled:true,constructionName:null,workplaceAvailable:true,onClose:()=>{},onViewCitizen:()=>{}}));
    for (const changes of [{age:0},{age:13},{age:65},{race:'elf',age:750},{status:'injured'},{status:'dead'},{away:1},{role:'notable'}]) {
      const output=render(changes);assert(output.includes('civic-modal citizen-profile-modal'));assert(output.includes('Family &amp; connections'));
      assert(output.includes('citizen-profile-personal'));
      assert(output.includes('<h3>Memories</h3>'));
      assert(!output.includes('Trades &amp; experience'));assert(!output.includes('Trade proficiency radar'));assert(!output.includes('days of experience'));
    }
    assert.match(render({status:'exhausted'}), /Exhausted.*25% of normal/);
    for(const changes of [{age:14},{age:64},{race:'elf',age:200}]) assert(render(changes).includes('Trades &amp; experience'));
  });
  const notable=snapshot().citizens.find(c=>c.id===4);
  dm=true;
  await expectStatus(await experienceRoute.PATCH(request('/api/admin/citizens/4/experience',{experience:experienceOf(notable),expectedExperience:experienceOf(notable)}),{params:Promise.resolve({id:'4'})}),400);
  const notableHtml=renderToStaticMarkup(React.createElement(Profile,{citizen:{...notable,buildingName:null,spouseName:null,relatives:[]},isDm:true,professionsEnabled:true,constructionName:null,workplaceAvailable:true,onClose:()=>{},onViewCitizen:()=>{}}));
  assert(!notableHtml.includes('Trades &amp; experience'));assert(!notableHtml.includes('Guard duty'));assert(!notableHtml.includes('Trade proficiency radar'));assert(notableHtml.includes('Family &amp; connections'));checks++;
  reset();database.update(city).set({professionsEnabled:1}).run();
  test('unpractised skill loses one experience day per seven consecutive inactive days',()=>{
    const state=snapshot();const worker=state.citizens.find(c=>c.id===2);worker.buildingId=null;worker.woodcuttingDays=5;
    const six=simulateTime(state,'1492-01-07').citizens.find(c=>c.id===2);assert.equal(six.woodcuttingDays,5);assert.equal(six.woodcuttingIdleDays,6);
    const seven=simulateTime(state,'1492-01-08').citizens.find(c=>c.id===2);assert.equal(seven.woodcuttingDays,4);assert.equal(seven.woodcuttingIdleDays,0);assert.equal(tradeLevel(seven.woodcuttingDays).name,'Novice');
    const fourteen=simulateTime(state,'1492-01-15').citizens.find(c=>c.id===2);assert.equal(fourteen.woodcuttingDays,3);
  });
  test('practice resets its inactivity counter while other trades continue to decay',()=>{
    const state=snapshot();const worker=state.citizens.find(c=>c.id===1);worker.fishingDays=5;worker.fishingIdleDays=6;worker.constructionDays=10;worker.constructionIdleDays=6;
    const result=simulateTime(state,'1492-01-02').citizens.find(c=>c.id===1);
    assert.equal(result.fishingDays,6);assert.equal(result.fishingIdleDays,0);assert.equal(result.constructionDays,9);assert.equal(result.constructionIdleDays,0);
  });
  test('decay pauses when disabled and preserves deceased, draft and notable records',()=>{
    for (const change of [{status:'dead'},{draft:1},{role:'notable'}]) {
      const state=snapshot();const worker=state.citizens.find(c=>c.id===2);Object.assign(worker,change,{buildingId:null,woodcuttingDays:10,woodcuttingIdleDays:6});
      const result=simulateTime(state,'1492-01-20').citizens.find(c=>c.id===2);assert.equal(result.woodcuttingDays,10);assert.equal(result.woodcuttingIdleDays,6);
    }
    const state=snapshot();state.city.professionsEnabled=0;state.citizens[0].constructionDays=10;state.citizens[0].constructionIdleDays=6;
    const result=simulateTime(state,'1492-01-20');assert.equal(result.citizens[0].constructionDays,10);assert.equal(result.citizens[0].constructionIdleDays,6);
  });
  test('decay never makes experience negative and injury or absence counts as inactivity',()=>{
    for (const change of [{status:'injured'},{away:1}]) {
      const state=snapshot();const worker=state.citizens.find(c=>c.id===1);Object.assign(worker,change,{fishingDays:1,fishingIdleDays:6});
      const result=simulateTime(state,'1492-01-20').citizens.find(c=>c.id===1);assert.equal(result.fishingDays,0);assert.equal(result.fishingIdleDays,0);
    }
  });
  database.update(citizens).set({buildingId:null,woodcuttingDays:5}).where(eq(citizens.id,2)).run();
  async function advance(newDate) { return timeRoute.POST(new NextRequest('http://localhost/api/admin/time',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({newDate})})); }
  dm=true;await expectStatus(await advance('1492-01-07'),200);
  assert.equal(snapshot().citizens.find(c=>c.id===2).woodcuttingIdleDays,6);
  const decayPreview=await(await timeRoute.GET(new NextRequest('http://localhost/api/admin/time?newDate=1492-01-08'))).json();
  const decayAdvance=await(await advance('1492-01-08')).json();for(const field of ['food','gold','materials'])assert.equal(decayAdvance[field],decayPreview[field]);checks++;
  const decayed=snapshot().citizens.find(c=>c.id===2);assert.equal(decayed.woodcuttingDays,4);assert.equal(decayed.woodcuttingIdleDays,0);
  assert(database.select().from(townRecords).all().some(r=>r.type==='experience'&&r.description.includes('is now Novice in Woodcutting')));
  database.update(citizens).set({woodcuttingIdleDays:6,fishingDays:5,fishingIdleDays:4}).where(eq(citizens.id,2)).run();
  const beforeEdit=snapshot().citizens.find(c=>c.id===2);
  await expectStatus(await experienceRoute.PATCH(request('/api/admin/citizens/2/experience',{experience:{...experienceOf(beforeEdit),woodcuttingDays:15},expectedExperience:experienceOf(beforeEdit)}),{params:Promise.resolve({id:'2'})}),200);
  const afterEdit=snapshot().citizens.find(c=>c.id===2);assert.equal(afterEdit.woodcuttingIdleDays,0);assert.equal(afterEdit.fishingIdleDays,4);
  reset();
  const { buildEconomySnapshot, daysOfSupply } = require('../lib/economy.ts');
  const economyRoute = require('../app/api/economy/route.ts');
  test("Neverember's six objectives require five completed upgrades and no ruins",()=>{
    const {defaults,rebuilding,validGoals}=require("../lib/rebuilding.ts");
    assert(validGoals(defaults));
    const metrics={buildings:5,ruins:0,population:100,guards:30,gold:500,morale:30};
    assert.equal(rebuilding(defaults,metrics).percent,100);
    const legacy = Object.fromEntries(Object.entries(defaults).map(([k,v])=>[k,{target:v.target,weight:k==="gold"?99:k==="guards"?0:1}]));
    const converted = require("../lib/rebuilding.ts").readGoals(JSON.stringify(legacy));
    assert.equal(rebuilding(converted,{...metrics,gold:0,guards:0}).percent,80);
    for(const key of Object.keys(metrics)){
      assert.equal(rebuilding(defaults,{...metrics,[key]:key==="ruins"?1:0}).percent,83);
    }
    for(const key of Object.keys(metrics)){
      assert(rebuilding(defaults,{...metrics,[key]:key==="ruins"?1:metrics[key]-1}).percent<100);
    }
    const state=snapshot();
    state.city.rebuildingVisible=0;
    assert.equal(buildEconomySnapshot(state).rebuilding,null);
    state.city.rebuildingVisible=1;
    const value=key=>buildEconomySnapshot(state).rebuilding.rows.find(r=>r.key===key).current;
    state.city.plotState=JSON.stringify({levels:{}});
    const buildings=value("buildings"),ruins=value("ruins");
    state.city.plotState=JSON.stringify({levels:{"17":0,"01":3}});
    assert.equal(value("buildings"),buildings);
    assert.equal(value("ruins"),ruins-1);
    const fishery=state.buildings.find(b=>b.id==="fishery");
    state.buildings=state.buildings.filter(b=>b.id!=="residential");
    state.buildings.push({...fishery,id:"residential",level:"level_3"});
    assert.equal(value("buildings"),buildings);
    fishery.level="level_3";
    assert.equal(value("buildings"),buildings+1);
  });
  await expectStatus(await settingsRoute.PATCH(request('/api/admin/settings',{rebuildingVisible:"false"})),400);
  for(const rebuildingVisible of [true,false]){
    await expectStatus(await settingsRoute.PATCH(request('/api/admin/settings',{rebuildingVisible})),200);
    assert.equal((await (await settingsRoute.GET()).json()).rebuildingVisible,rebuildingVisible);
  }
  test("disabled workplaces do not pause residents, and unavailable sites explain the count", () => {
    const state = snapshot();
    const fish = state.buildings.find(b => b.id === "fishery");
    state.buildings.push({...fish,id:"barge_yard",name:"Barge Yard"}, {...fish,id:"aubreys_shoppe",name:"Aubrey"});
    state.city.hiddenBuildings = '["barge_yard"]';
    for (const c of state.citizens.filter(c => [1,4].includes(c.id))) c.buildingId = "barge_yard";
    const report = buildEconomySnapshot(state);
    assert.equal(report.population.jobs.paused, 0);
    assert.equal(report.population.jobs.available, 1);
    assert.equal(report.freeWorkers, 1);
    assert.equal(report.population.workingNotables, 0);
    assert.equal(state.citizens.find(c => c.id === 1).buildingId, "barge_yard");
    fish.level = "ruined";
    state.citizens.find(c => c.id === 4).buildingId = "fishery";
    assert.deepEqual(buildEconomySnapshot(state).population.pausedSites, [{name:"fishery",count:1,reason:"in ruins"}]);
    state.city.concealedBuildings = '["fishery"]';
    assert.deepEqual(buildEconomySnapshot(state).population.pausedSites, []);
  });
  test("population counts each living citizen once and protects unrevealed races", () => {
    const state = snapshot();
    const person = id => state.citizens.find(c => c.id === id);
    Object.assign(person(1), {race:"gnome", concealed:1});
    person(2).buildingId = null;
    person(3).race = "gnome";
    person(3).gender = "female";
    person(7).status = "injured";
    person(8).race = "elf";
    state.citizens.push({...person(8),id:99,draft:0,status:"dead"});
    state.buildings.find(b => b.id === "barracks").upgradeEndDate = "1492-01-03";
    const report = buildEconomySnapshot(state);
    const p = report.population;
    assert.equal(p.total,9);
    assert.deepEqual(p.genders,{female:1,male:7,unrevealed:1,unknown:0});
    assert.deepEqual(p.jobs,{working:3,available:1,paused:1,injured:1,away:1,other:2});
    assert.equal(p.jobs.available,report.freeWorkers);
    assert.equal(p.workingNotables,1);
    assert.deepEqual([p.children,p.adults,p.elders],[1,7,1]);
    assert.deepEqual(p.races,[{race:"human",count:7},{race:"gnome",count:1},{race:"unrevealed",count:1}]);
    const Ledger = require("../components/hud/PopulationLedger.tsx").default;
    const render = population => renderToStaticMarkup(React.createElement(Ledger,{population}));
    assert.match(render(p),/33%/);
    assert.match(render(p),/barracks · under construction \(1\)/);
    assert.match(render(p),/gnome/);
    assert.match(render(p),/Residents by gender/);
    assert.equal(render(p).match(/<ul class="distribution">/g).length, 2);
    const bars = [...render(p).matchAll(/<rect width="([0-9.]+)%"/g)].map(m => Number(m[1]));
    assert.deepEqual(bars.filter((_,i) => i % 2).map(width => Math.round(width * p.total / 100)), [7,1,1,1,7,1]);
    const empty = buildEconomySnapshot({...state,citizens:[]}).population;
    assert.doesNotMatch(render(empty),/NaN|Infinity|<circle/);
  });
  test("age histogram keeps empty decades, groups long-lived residents and hides concealed ages", () => {
    const state = snapshot();
    const people = [0,9,10,89,90,320,27,42,57].map((age,i) => ({
      ...state.citizens[0], age, id:i+1, away:+(i===1), concealed:+(i===6),
      draft:+(i===7), status:i===8 ? "dead" : "healthy",
    }));
    const census = citizens => buildEconomySnapshot({...state,citizens}).population;
    const p = census(people);
    assert.deepEqual(p.ageBands.map(b=>b.count),[2,1,0,0,0,0,0,0,1,2]);
    assert.equal(p.total,7);
    const Ledger = require("../components/hud/PopulationLedger.tsx").default;
    const render = population => renderToStaticMarkup(React.createElement(Ledger,{population}));
    assert.match(render(p),/Residents by age in years/);
    assert.match(render(p),/90\+/);
    assert.match(render(p),/Age unrevealed · 1/);
    assert.doesNotMatch(render(census([people[6]])),/NaN|Infinity|class="histogram"/);
  });
  test("age takes precedence over a notable location and absences in the workforce chart", () => {
    const state = snapshot();
    const elder = {...state.citizens[0], role:"notable", age:85, buildingId:"market"};
    state.citizens = [elder, ...Array.from({length:5}, (_,i) => ({
      ...state.citizens[0], id:i+2, age:i+1, buildingId:null, away:i===0 ? 1 : 0,
    }))];
    const p = buildEconomySnapshot(state).population;
    assert.deepEqual([p.children,p.elders,p.jobs.other,p.workingNotables,p.present],[5,1,6,0,5]);
    assert.equal(Object.values(p.jobs).reduce((a,b)=>a+b),p.total);
  });
  test('economy reconciles every resource with authoritative daily rates in both modes',()=>{
    for (const enabled of [0,1]) {
      const state=snapshot();state.city.professionsEnabled=enabled;
      const report=buildEconomySnapshot(state);
      const expected=calculateDailyRates(withWorkforce(state.buildings,state.citizens,!!enabled),state.citizens.filter(c=>c.draft!==1&&c.status!=='dead').length,0,1,report.morale,100,1.45);
      for(const r of ['gold','materials','food']) {
        assert.equal(report.rates[r],expected[r]);
        const ledger=report.buildings.reduce((n,b)=>n+b.production[r],0)+report.otherActivity[r]+report.rounding[r]-(r==='food'?report.rates.foodConsumption:0);
        assert(Math.abs(ledger-report.rates[r])<.00001);
      }
      assert.equal(report.buildings.find(b=>b.id==='fishery').assignedWorkers,1);
      assert(!report.buildings.some(b=>b.id==='residential'));
    }
  });
  test('economy respects output overrides, skill weights, inactive production and costs',()=>{
    const state=snapshot();state.city.professionsEnabled=1;
    const fish=state.buildings.find(b=>b.id==='fishery');fish.foodPerWorker=20;fish.wagePerWorker=3;
    state.citizens.find(c=>c.id===1).fishingDays=60;
    const report=buildEconomySnapshot(state);const row=report.buildings.find(b=>b.id==='fishery');
    assert.equal(row.averageProficiency,115);assert.equal(row.wages,3);
    assert.equal(row.production.food,Math.round((1.15+1)*20*report.rates.moraleMultiplier*10000)/10000);
    assert.equal(row.wagePerUnit.gold,Math.round(3/row.production.food*10000)/10000);
    fish.upgradeEndDate='1492-01-05';
    const paused=buildEconomySnapshot(state).buildings.find(b=>b.id==='fishery');
    assert.equal(paused.status,'construction');assert.equal(paused.production.food,0);assert.equal(paused.wages,0);assert.equal(paused.vacancies,0);
    fish.upgradeEndDate=null;fish.level='ruined';
    assert.equal(buildEconomySnapshot(state).buildings.find(b=>b.id==='fishery').production.food,0);
  });
  test('economy excludes hidden buildings and protects concealed and draft identities',()=>{
    const state=snapshot();state.city.professionsEnabled=1;state.city.hiddenBuildings='["lumberyard"]';state.city.concealedBuildings='["tavern"]';
    state.citizens.find(c=>c.id===1).concealed=1;
    state.citizens.find(c=>c.id===2).buildingId='tavern';
    const report=buildEconomySnapshot(state);const row=report.buildings.find(b=>b.id==='fishery');
    assert(!report.buildings.some(b=>['lumberyard','tavern'].includes(b.id)));
    assert(report.otherActivity.gold>0);
    const secret=row.workers.find(c=>c.name==='???');assert.equal(secret.id,null);assert.equal(secret.proficiency,null);assert.equal(secret.strongerTrade,null);assert.equal(row.averageProficiency,null);
    assert(!row.workers.some(c=>c.id===8));assert(!row.candidates.some(c=>c.id===8||c.id===1));
    assert.equal(row.workers.find(c=>c.id===4).level,null);
  });
  test('available candidates are eligible, unassigned and sorted by the relevant trade',()=>{
    const state=snapshot();state.city.professionsEnabled=1;
    state.citizens.find(c=>c.id===2).buildingId=null;state.citizens.find(c=>c.id===2).fishingDays=60;
    const row=buildEconomySnapshot(state).buildings.find(b=>b.id==='fishery');
    assert(row.vacancies>0);assert.equal(row.candidates[0].id,2);assert.equal(row.candidates[0].proficiency,115);
    assert(!row.candidates.some(c=>[4,5,6,7,8,9].includes(c.id)));
    assert.equal(daysOfSupply(100,-5),20);assert.equal(daysOfSupply(-5,-1),0);assert.equal(daysOfSupply(100,0),null);assert.equal(daysOfSupply(100,5),null);
  });
  const { buildResourceHistory, resourceChange } = require('../lib/resource-history.ts');
  const audit=(id,date,type,description)=>({id,gameDate:date,realTs:'2026-01-01T00:00:00Z',type,description});
  test('resource history reverses real audit formats and keeps the final balance per recorded date',()=>{
    const records=[
      audit(1,'1492-01-01','resource','Resources adjusted: +20 gold. Reason: Supplies, +999 food'),
      audit(2,'1492-01-02','time_advance','Time advanced 1 days to 2 Hammer, 1492 DR. Net: -10 gold, +5 materials, +2 food.'),
      audit(3,'1492-01-02','resource','Market: Bought 3 food for 6 gold.'),
      audit(4,'1492-01-02','resource','Market: Sold 5 materials for 2.5 gold.'),
      audit(5,'1492-01-02','stash','Stash deposit: +10 gold from Player — "+99 gold".'),
      audit(6,'1492-01-02','upgrade','Fishery construction begun (→ Level II). Cost: 20 gold, 10 materials. Due: 3 Hammer, 1492 DR.'),
      audit(7,'1492-01-03','time_advance','Time advanced 1 days to 3 Hammer, 1492 DR. Net: -4 gold, +3 materials, +1 food.'),
      audit(8,'1492-01-03','upgrade','Fishery construction complete — now level_2.'),
    ];
    const result=buildResourceHistory('1492-01-03',{gold:92.5,materials:43,food:26},records);
    assert.equal(result.incomplete,false);
    assert.deepEqual(result.points,[{date:'1492-01-01',gold:120,materials:50,food:20},{date:'1492-01-02',gold:96.5,materials:40,food:25},{date:'1492-01-03',gold:92.5,materials:43,food:26}]);
    assert.equal(resourceChange(records[0]).delta.food,0);
  });
  test('legacy singular day audit records reconstruct the same balances as plural days',()=>{
    const stock={gold:77.8,materials:34.2,food:23.1};
    const text='Time advanced 1 day to 24 Eleasis, 1491 DR. Net: -22.2 gold, +14.2 materials, +3.1 food.';
    const report=buildResourceHistory('1491-08-25',stock,[audit(1,'1491-08-25','time_advance',text)]);
    assert.equal(report.incomplete,false);assert.equal(report.points.length,2);
    assert.deepEqual(report.points[0],{date:'1491-08-24',gold:100,materials:20,food:20});
    assert.deepEqual(report,buildResourceHistory('1491-08-25',stock,[audit(1,'1491-08-25','time_advance',text.replace('1 day to','1 days to'))]));
  });
  test('multi-day history has endpoints, not invented daily snapshots',()=>{
    const result=buildResourceHistory('1492-01-10',{gold:50,materials:20,food:30},[audit(1,'1492-01-10','time_advance','Time advanced 9 days to 10 Hammer, 1492 DR. Net: -50 gold, +10 materials, +20 food.')]);
    assert.deepEqual(result.points.map(p=>p.date),['1492-01-01','1492-01-10']);assert.equal(result.points[0].gold,100);
  });
  test('negative gold survives blocked debits and unrelated corrections; credits reduce debt',()=>{
    const records=[audit(1,'1492-01-02','time_advance','Morning report. Net: -24.75 gold, +5 materials, -5 food.'),
      audit(2,'1492-01-02','resource','Resources adjusted: -10 gold. Reason: Fine'),
      audit(3,'1492-01-02','resource','Resources adjusted: -3 materials. Reason: Repair')];
    const stock={gold:-369.85,materials:20,food:30};
    const history=buildResourceHistory('1492-01-02',stock,records);
    assert.equal(history.incomplete,false);
    assert.equal(history.points[0].gold,-345.1);
    records.push(audit(4,'1492-01-02','resource','Resources adjusted: +20 gold. Reason: Gift'));
    assert.equal(buildResourceHistory('1492-01-02',{...stock,gold:-349.85},records).points[0].gold,-345.1);
  });
  test('clamped resource adjustments leave earlier ambiguous balances empty',()=>{
    const records=[audit(1,'1492-01-02','time_advance','Time advanced 1 days to 2 Hammer, 1492 DR. Net: -5 gold, +2 materials, +1 food.'),audit(2,'1492-01-02','resource','Resources adjusted: -100 gold. Reason: Fine')];
    const result=buildResourceHistory('1492-01-02',{gold:0,materials:20,food:30},records);
    assert.equal(result.incomplete,true);assert.equal(result.points[0].gold,null);assert.equal(result.points[0].materials,18);assert.equal(result.points[1].gold,0);
  });
  test('unknown resource records and rewound calendars stop historical reconstruction',()=>{
    for(const entry of [audit(1,'1492-01-01','resource','Unknown resource correction'),audit(1,'1492-01-04','time_advance','Time advanced 1 days to 4 Hammer, 1492 DR. Net: -5 gold, +0 materials, +0 food.')]) {
      const result=buildResourceHistory('1492-01-03',{gold:100,materials:20,food:30},[entry]);assert.equal(result.incomplete,true);assert.equal(result.points.length,1);
    }
    assert.equal(resourceChange(audit(1,'1492-01-01','upgrade','Market construction cancelled. Resources lost.')),undefined);
    assert.equal(resourceChange(audit(1,'1492-01-01','upgrade','Palisade upgraded to Level 1. Cost: 100 gold, 40 materials.')).delta.gold,-100);
  });
  dm=false;
  const publicEconomy=await(await economyRoute.GET()).json();
  assert.equal(publicEconomy.stock.gold,1000);assert(!JSON.stringify(publicEconomy).includes('playerPassword'));assert(!JSON.stringify(publicEconomy).includes('Test 8'));checks++;
  assert(events>0);
  reset();
  database.update(city).set({professionsEnabled:1,stormActive:1}).run();
  test('partial production scales gross output after morale, not wages or food consumption',()=>{
    const initial=snapshot();
    const full=simulateTime(initial,'1492-01-02');
    const quarter=simulateTime(initial,'1492-01-02',25);
    const none=simulateTime(initial,'1492-01-02',0);
    assert.deepEqual(full,simulateTime(initial,'1492-01-02',100));
    assert.equal(none.gold,-full.rates.wages);
    assert.equal(none.food,-full.rates.foodConsumption);
    assert.equal(none.materials,0);
    for(const key of ['gold','materials','food']) {
      assert(Math.abs(quarter[key]-(none[key]+(full[key]-none[key])/4))<0.00011);
    }
    const multi=simulateTime(initial,'1492-01-05',25);
    const stocked=snapshot();
    stocked.city.food=stocked.city.materials=499;
    stocked.buildings.push({...stocked.buildings[0],id:"warehouse",level:"level_1"});
    stocked.buildings.find(b=>b.id==="fishery").foodPerDay=100;
    stocked.buildings.find(b=>b.id==="lumberyard").matsPerDay=100;
    const capped=simulateTime(stocked,"1492-01-02");
    for(const key of ["food","materials"]){
      assert.equal(capped.city[key],500);
      assert(capped.lastDay.lost[key]>0);
    }
    stocked.city.food=650;
    assert.equal(simulateTime(stocked,"1492-01-02").city.food,650);
    stocked.buildings.at(-1).level="level_2";
    assert(simulateTime(stocked,"1492-01-02").city.food>650);
    const split=simulateTime(quarter,'1492-01-05');
    assert.deepEqual(multi.city,split.city);
    assert.deepEqual(multi.citizens,split.citizens);
  });
  test('short days preserve negative building rates even when offset by another building',()=>{
    const buildings=[{...snapshot().buildings[0],id:'pinchwit_farm',workers:0,notableWorkers:0,foodPerDay:-2},
      {...snapshot().buildings[0],workers:0,notableWorkers:0,foodPerDay:8}];
    assert.equal(calculateDailyRates(buildings,0,0,0,-20,0).food,-2);
    assert.equal(calculateDailyRates(buildings,0,0,0,-20,25).food,-0.4);
    assert.equal(calculateDailyRates(buildings,0,0,0,-20,100).food,4.4);
  });
  const partialBody={newDate:'1492-01-03',firstDayProduction:25};
  for(const firstDayProduction of [-1,101,0.5,null,'50']) {
    await expectStatus(await timeRoute.POST(request('/api/admin/time',{...partialBody,firstDayProduction})),400);
  }
  await expectStatus(await timeRoute.GET(new NextRequest('http://localhost/api/admin/time?newDate=1492-01-03&firstDayProduction=abc')),400);
  const partialPreview=await (await timeRoute.GET(new NextRequest('http://localhost/api/admin/time?newDate=1492-01-03&firstDayProduction=25'))).json();
  const checked = {...partialBody, revision:partialPreview.revision};
  assert.ok(checked.revision);
  database.update(city).set({gold:999}).run();
  await expectStatus(await timeRoute.POST(request('/api/admin/time',checked)),409);
  assert.equal(snapshot().city.gold,999);
  database.update(city).set({gold:1000}).run();
  const partialSaved=await (await timeRoute.POST(request('/api/admin/time',checked))).json();
  test('partial preview, saved balances and Gazette history agree',()=>{
    const reports=database.select().from(townRecords).where(eq(townRecords.type,'time_advance')).all();
    assert.equal(reports.length,partialPreview.days);
    assert.match(reports[0].description,/25%/);
    for(const key of ['gold','materials','food']) {
      assert.equal(partialSaved[key],partialPreview[key]);
      assert.ok(Math.abs(reports.reduce((n,r)=>n+resourceChange(r).delta[key],0)-partialSaved[key])<.00001);
      assert.equal(snapshot().city[key],1000+partialSaved[key]);
    }
  });

  const multi=await (await timeRoute.POST(request('/api/admin/time',{newDate:"1492-01-06",firstDayProduction:50}))).json();
  test("daily Gazette reports preserve exact totals and localize legacy entries",()=>{
    const days=database.select().from(townRecords).where(eq(townRecords.type,"time_advance")).all().slice(-3);
    assert.deepEqual(days.map(r=>r.gameDate),["1492-01-04","1492-01-05","1492-01-06"]);
    assert.match(days[0].description,/50%/);
    assert.doesNotMatch(days[1].description,/50%/);
    for(const key of ["gold","food","materials"]) assert.ok(Math.abs(days.reduce((n,r)=>n+resourceChange(r).delta[key],0)-multi[key])<.00001);
    const {translate}=require("../lib/translate");
    for(const desc of [days[0].description,"Time advanced 1 days to 2 Hammer, 1492 DR. Net: -1 gold, +2 materials, +0 food."]){
      assert.match(translate.pl.record("time_advance",desc),/^Raport poranny/);
      assert.match(translate.en.record("time_advance",desc),/^Morning report/);
    }
  });

  reset();
  const markAway=id=>citizenRoute.PATCH(request('/api/admin/citizens/'+id,{action:'toggle_away'}),{params:Promise.resolve({id:String(id)})});
  const changeHealth = (id,status) => citizenRoute.PATCH(request('/api/admin/citizens/'+id,{action:"set_status",status}),{params:Promise.resolve({id:String(id)})});
  database.update(citizens).set({gender:"female"}).where(eq(citizens.id,1)).run();
  for(const status of ["injured","injured","healthy","exhausted"]) await expectStatus(await changeHealth(1,status),200);
  await expectStatus(await markAway(1),200);
  await expectStatus(await markAway(1),200);
  await expectStatus(await markAway(8),200);
  test("Gazette records health and absence transitions once and excludes drafts",()=>{
    const entries=database.select().from(townRecords).all();
    assert.deepEqual(entries.map(r=>r.descriptionPl),["Test 1 została ranna.","Test 1 wróciła do zdrowia.","Test 1 jest wyczerpana.","Test 1 opuściła Leilon.","Test 1 wróciła do Leilon."]);
    assert(entries.every(r=>r.type==="population" && r.gameDate==="1492-01-01" && r.description.startsWith("Test 1 ")));
  });
  reset();
  await expectStatus(await markAway(4),200);
  await expectStatus(await markAway(1),200);
  test('away regular and notable workers produce nothing even with stale stored counts',()=>{
    const state=snapshot();
    const fish=state.buildings.find(b=>b.id==='fishery');
    assert.equal(fish.workers,0); assert.equal(fish.notableWorkers,0);
    for(const enabled of [true,false]){
      const [row]=withWorkforce([{...fish,workers:5,notableWorkers:2}],state.citizens,enabled);
      assert.equal(row.workers,0);assert.equal(row.notableWorkers,0);
      assert.equal(calculateDailyRates([row],0).food,0);
    }
  });
  test('staffed locations close only when no active helper or notable remains', () => {
    const { buildings, citizens } = snapshot();
    const absent = citizens.filter(c => c.id === 1 || c.id === 4);
    for (const id of ['aubreys_shoppe', 'tavern', 'pinchwit_farm', 'smithy']) {
      const site = { ...buildings[0], id, level: 'level_2', upgradeEndDate: null };
      const staff = absent.map(c => ({ ...c, buildingId: id }));
      const [empty] = withWorkforce([site], staff, true);
      assert.equal(buildingStatusLabel(empty, 'Level II'), 'Level II · Closed');
      for (const person of staff) {
        const [open] = withWorkforce([site], [{ ...person, away: 0 }], true);
        assert.equal(buildingStatusLabel(open, 'Level II'), 'Level II');
      }
      assert.equal(buildingStatusLabel({ ...empty, level: 'ruined' }, 'Ruined'), 'Ruined');
      assert.equal(buildingStatusLabel({ ...empty, upgradeEndDate: '1492-01-03' }, 'Building'), 'Building');
      assert.equal(buildingStatusLabel({ ...empty, id: 'fishery' }, 'Level II'), 'Level II');
    }
  });
  await expectStatus(await markAway(1),200);
  assert.equal(snapshot().citizens.find(c=>c.id===1).buildingId,'fishery');
  for(let id=11;id<=14;id++)database.insert(citizens).values({id,firstName:'Worker',lastName:String(id),age:25}).run();
  const playerBuildings=require('../app/api/buildings/route.ts');
  const adminBuildings=require('../app/api/admin/buildings/route.ts');
  const crewRequest=workers=>request('/api/buildings',{buildingId:'fishery',action:'set_workers',workers});
  await expectStatus(await playerBuildings.PATCH(crewRequest(4)),200);
  assert.equal(snapshot().buildings.find(b=>b.id==='fishery').workers,4);
  await expectStatus(await adminBuildings.PATCH(crewRequest(3)),200);
  assert.equal(snapshot().buildings.find(b=>b.id==='fishery').workers,3);
  assert.equal(snapshot().citizens.find(c=>c.id===7).buildingId,'fishery');
  await expectStatus(await adminBuildings.PATCH(crewRequest(4)),200);
  await expectStatus(await citizenRoute.PATCH(request('/api/admin/citizens/14',{action:'assign',buildingId:'fishery'}),{params:Promise.resolve({id:'14'})}),200);
  await expectStatus(await markAway(7),200);
  await expectStatus(await markAway(4),200);
  test('a returning worker never displaces a replacement; notables work separately',()=>{
    const state=snapshot();
    const fish=state.buildings.find(b=>b.id==='fishery');
    assert.equal(fish.workers,5);assert.equal(fish.notableWorkers,1);
    assert.equal(state.citizens.find(c=>c.id===7).buildingId,null);
    assert.equal(state.citizens.find(c=>c.id===7).away,0);
  });
  reset();
  for (const statement of fs.readFileSync(path.join(root, 'drizzle/migrations/0029_citizen_memories.sql'), 'utf8').split('--> statement-breakpoint')) sql.exec(statement);
  // The other two tables already have their current columns from getTableConfig above.
  for (const statement of fs.readFileSync(path.join(root, 'drizzle/migrations/0045_campaign_translations.sql'), 'utf8').split('--> statement-breakpoint')) {
    if (statement.includes("citizen_memories") || statement.includes("CREATE TRIGGER")) sql.exec(statement);
  }
  test("source edits clear stale Polish text, status changes keep it", () => {
    sql.exec("SAVEPOINT translation_check");
    sql.exec("INSERT INTO quests(id,description,description_pl) VALUES(999,'Ask Torver','Zapytaj kowala')");
    sql.exec("UPDATE quests SET status='completed' WHERE id=999");
    const translation = () => sql.prepare("SELECT description_pl FROM quests WHERE id=999").pluck().get();
    assert.equal(translation(),"Zapytaj kowala");
    sql.exec("UPDATE quests SET description='Ask Brina' WHERE id=999");
    assert.equal(translation(),null);
    sql.exec("ROLLBACK TO translation_check; RELEASE translation_check");
  });
  const mcp = require('../app/api/mcp/route.ts');
  const publicMemories = require('../app/api/citizens/[id]/memories/route.ts');
  const adminMemories = require('../app/api/admin/citizens/[id]/memories/route.ts');
  const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
  const { StreamableHTTPClientTransport } = require('@modelcontextprotocol/sdk/client/streamableHttp.js');
  const endpoint = new URL('http://localhost/api/mcp');
  const token = require('node:crypto').randomBytes(32).toString('hex');
  const auth = { Authorization: 'Bearer ' + token };
  delete process.env.LEILON_MCP_TOKEN;
  assert.equal((await mcp.POST(new Request(endpoint))).status, 503);
  process.env.LEILON_MCP_TOKEN = token;
  assert.equal((await mcp.POST(new Request(endpoint))).status, 401);
  assert.equal((await mcp.POST(new Request(endpoint, {headers:{ ...auth, Origin:'https://example.com' }}))).status, 403);
  const client = new Client({ name: 'campaign-test', version: '1' });
  await client.connect(new StreamableHTTPClientTransport(endpoint, {
    requestInit: { headers: auth },
    fetch: async (url, init) => init.method === 'POST' ? mcp.POST(new Request(url, init)) : new Response(null, {status:405}),
  }));
  assert.equal((await client.listTools()).tools.length, 5);
  async function call(name, args, fails = false) {
    const res = await client.callTool({ name, arguments: args });
    assert.equal(!!res.isError, fails, JSON.stringify(res.content));
    checks++;
    return res.structuredContent;
  }
  await call('list_citizens', {limit:51}, true);
  const guards = await call('list_citizens', { query:'guard barracks', draft:false });
  assert.equal(guards.items[0].id,10);
  assert.equal((await call('list_citizens', {limit:1})).nextOffset, 1);
  const guard = await call('get_citizen', {citizenId:10});
  assert.equal(guard.occupation,'Guard');
  assert.deepEqual(guard.trades.map(t=>t.name),['Construction','Fishing','Woodcutting','Guard duty','Farming','Crafting']);
  assert(!('notes' in guard));
  assert.deepEqual((await call('get_citizen',{citizenId:5})).trades,[]);
  const person = { firstName:'Ada', lastName:'Rowan', race:'elf', gender:'female', age:35 };
  const initialCount = snapshot().city.population;
  const draft = await call('create_citizen', person);
  assert.equal(draft.draft,true);
  assert.equal(snapshot().city.population,initialCount);
  assert.equal(database.select().from(townRecords).all().length,0);
  await call('create_citizen', person,true);
  await call('create_citizen', {...person, age:-1},true);
  const bard = await call('create_citizen',{...person,firstName:'Ina',role:'notable',npcRole:'Bard',publish:true});
  assert.equal(bard.occupation,'Bard');
  assert.equal(snapshot().city.population,10);
  assert.equal(database.select().from(townRecords).all().length,1);
  const input = {citizenId:bard.id,content:'The bells rang at dawn.'};
  const {memory} = await call('set_citizen_memory',input);
  assert.equal(memory.gameDate,'1492-01-01');
  assert.equal((await call('set_citizen_memory',input)).memory.id,memory.id);
  const edit = {memoryId:memory.id,revision:1};
  await call('set_citizen_memory',{...input,edit,citizenId:draft.id},true);
  await call('set_citizen_memory',{...input,content:' '},true);
  await call('set_citizen_memory',{...input,gameDate:'1492-02-31'},true);
  await call('set_citizen_memory',{...input,citizenId:99999},true);
  await call('set_citizen_memory',{...input,edit,content:'A single bell rang.'});
  await call('set_citizen_memory',{...input,edit},true);
  const history = await call('list_citizen_memories',{citizenId:bard.id});
  assert.equal(history.total,1);
  assert.equal(history.items[0].revision,2);
  assert.equal((await call('get_citizen',{citizenId:bard.id})).recentMemories[0].content,'A single bell rang.');
  await client.close();
  delete process.env.LEILON_MCP_TOKEN;
  const context = id => ({params: Promise.resolve({id:String(id)})});
  dm = false;
  assert.equal((await publicMemories.GET(null,context(draft.id))).status,404);
  assert.equal((await (await publicMemories.GET(null,context(bard.id))).json())[0].content,'A single bell rang.');
  assert.equal((await adminMemories.POST(request('/',input),context(bard.id))).status,401);
  database.update(citizens).set({concealed:1}).where(eq(citizens.id,bard.id)).run();
  assert.equal((await publicMemories.GET(null,context(bard.id))).status,404);
  dm = true;
  const deleteReq = new Request(endpoint,{method:'DELETE',body:JSON.stringify({...edit,revision:2})});
  assert.equal((await adminMemories.DELETE(deleteReq,context(bard.id))).status,204);
  assert.deepEqual(await (await publicMemories.GET(null,context(bard.id))).json(),[]);
  await expectStatus(await adminMemories.POST(request('/',{content:'Hidden until published.'}),context(draft.id)),200);
  database.delete(citizens).where(eq(citizens.id,draft.id)).run();
  assert.equal(database.select().from(schema.citizenMemories).all().length,0);
  reset();
  test("upgrade preview compares worker slots, rates and full production", () => {
    const { upgradeBenefits } = require("../lib/tech-tree.ts");
    const site = {id:"fishery",level:"level_1"};
    const {details} = upgradeBenefits(site,"level_2",true);
    assert.deepEqual(details.filter(row=>row.resource==="food").map(row=>[row.from,row.to]), [["3","5"],["15","50"]]);
    assert.ok(details.some(row=>row.label==="Pracownicy" && row.from==="5" && row.to==="10"));
    const custom = upgradeBenefits({...site,foodPerWorker:4},"level_2",true);
    assert.deepEqual(custom.details.filter(row=>row.resource==="food").map(row=>[row.from,row.to]), [["20","40"]]);
  });
  test("tech tree includes missing plans, quest locks, base costs and special level caps", () => {
    const { techTree } = require("../lib/tech-tree.ts");
    const state = snapshot();
    const tavern = state.buildings.find(b => b.id === "tavern");
    tavern.upgradeQuest = {id:123,status:"active", title:"Find ale"};
    const guild = () => renderToStaticMarkup(React.createElement(require("../components/hud/TechTreeOverlay.tsx").default,{snapshot:{...state,mapSettings:{hiddenBuildings:[],concealedBuildings:[]}}}));
    assert.match(guild(), /class="questLink"[^>]*aria-haspopup="dialog".*lucide-swords.*Find ale/s);
    tavern.upgradeQuest.draft=true;
    assert(!guild().includes("Find ale"));
    tavern.upgradeQuest.draft=false;
    state.buildings.push({id:"barge_yard",name:"Secret port",level:"level_3"});
    const branches = techTree({...state, mapSettings:{hiddenBuildings:["barge_yard"],concealedBuildings:["fishery"]}});
    const branch = id => branches.find(b=>b.id===id);
    assert.equal(branches.length,Object.keys(BUILDING_BLUEPRINTS).filter(id=>!["residential","settlers_camp"].includes(id)).length);
    assert(!branches.some(b=>b.steps.some(s=>s.effects.some(e=>e.startsWith("Trains ")))));
    assert(branch("barge_yard").steps.every(s=>s.effects.includes("−2 materials each")));
    assert.deepEqual(branch("palisade").steps.map(s=>s.effects),[
      ["Fixed Palisade","+5 points to town safety"],
      ["Gates","+10 points to town safety","Requires 2 guards per gate · 4 total","Base wages · 4 gold/day"],
      ["Reinforced Walls","+15 points to town safety"],
    ]);
    const shop = branch("aubreys_shoppe").steps;
    assert.deepEqual(shop.map(s=>s.effects[0]),["3 items in stock","6 items in stock","9 items in stock"]);
    assert.deepEqual(shop.map(s=>s.feature),["Magic Item Store","Magic Item Buyback",undefined]);
    assert.match(shop[0].description,/selection changes every day/);
    assert.match(shop[1].description,/back to Aubrey/);
    assert(shop.every(s=>s.cost?.gold>0 && s.cost.materials>0 && s.cost.days>0));
    assert.equal(branch("settlers_camp"),undefined);
    assert.equal(branch("residential"),undefined);
    assert.equal(branch("fishery").steps.length,0);
    assert.equal(branch("barge_yard").current,0);
    assert.deepEqual(branch("barge_yard").steps.map(s=>s.feature),[undefined,"Trade contracts",undefined]);
    const tower = branch("tower_of_talivar").steps;
    assert.deepEqual(tower.map(s=>s.feature),["Decrees · 1 slot",undefined,undefined]);
    assert.deepEqual(tower.slice(1).map(s=>s.effects[0]),["+1 decree slot · 2 total","+1 decree slot · 3 total"]);
    assert.deepEqual(branch("smithy").steps.map(s=>s.feature),[undefined,undefined,"Enchantments"]);
    assert.deepEqual(branch("market").steps.map(s=>s.feature),["Trade",undefined,undefined]);
    assert.deepEqual(branch("market").steps.map(s=>s.effects.find(e=>e.startsWith("Exchange "))),["Exchange 2:1","Exchange 1.5:1","Exchange 1.25:1"]);
    assert.deepEqual(branch("tavern").steps.map(s=>s.feature),[undefined,undefined,"Expeditions"]);
    const steps = branches.flatMap(b=>b.steps);
    assert.deepEqual(branch("builders_guild").steps.map(s=>s.feature),[undefined,"Parallel Construction",undefined]);
    assert.match(branch("builders_guild").steps[1].description,/Only one can be strategic/);
    assert.equal(steps.filter(s=>s.description).length,8);
    for(const step of steps) assert.equal(!!step.description,!!step.feature);
    assert.match(branch("barge_yard").steps[1].description,/ships to other cities/);
    assert.match(branch("market").steps[0].description,/local market/);
    assert.equal(branch("tavern").quest,"Find ale");
    assert.equal(branch("tavern").steps[1].cost.gold,120);
    assert.equal(branch("builders_guild").steps[1].cost.gold,100);
  });
  database.update(city).set({materials:3000}).run();
  const changeLevel = (buildingId, action = "upgrade") =>
    adminBuildings.PATCH(request("/api/admin/buildings", { buildingId, action }));
  const guildTree = id => require("../lib/tech-tree.ts").techTree({
    ...snapshot(), mapSettings: {hiddenBuildings: [], concealedBuildings: []},
  }).find(b => b.id === id);
  assert.equal(guildTree("builders_guild").steps[1].requirement, null);
  assert.equal(guildTree("fishery").steps[1].requirement, "Requires Builders' Guild level II.");
  function staffGuild(count=10) {
    const current=snapshot().citizens.filter(c=>c.buildingId==="builders_guild").length;
    for(let i=current;i<count;i++) database.insert(citizens).values({
      id:9000+i,firstName:"Builder",lastName:String(i),age:30,buildingId:"builders_guild",constructionDays:10
    }).run();
  }
  await expectStatus(await changeLevel("palisade"),409);
  staffGuild();
  database.update(city).set({food:5000,gold:5000}).run();
  const beforeBlockedUpgrade = snapshot();
  await expectStatus(await changeLevel("fishery"), 409);
  assert.deepEqual(snapshot(), beforeBlockedUpgrade);
  assert.deepEqual(guildTree("palisade").steps.map(s=>s.cost.days),[10,7,14]);
  assert.deepEqual(require("../lib/game-data.ts").PALISADE_UPGRADES.map(u=>u.cost.materials),[300,400,500]);
  const repairCost = guildTree("palisade").steps[0].cost;
  await expectStatus(await changeLevel("palisade"), 200);
  const started = snapshot();
  assert.equal(started.city.palisadeLevel,0);
  assert.equal(started.city.gold,beforeBlockedUpgrade.city.gold-repairCost.gold);
  assert.equal(started.city.materials,beforeBlockedUpgrade.city.materials-repairCost.materials);
  const due = guildTree("palisade").finish;
  const {addDays:plusDays}=require("../lib/harptos.ts");
  assert.equal(due,plusDays(started.city.currentDate,10));
  const previewWall = await (await timeRoute.GET(new NextRequest('http://localhost/api/admin/time?newDate='+due))).json();
  assert.deepEqual(previewWall.completed.map(c=>[c.name,c.date,c.level]),[["Palisade",due,"Level 1"]]);
  assert.deepEqual(snapshot(),started);
  assert(!buildEconomySnapshot(started).buildings.some(b=>b.id==="palisade_project"));
  assert.equal(require("../lib/game-data.ts").palisadeUpgrade(0).days,10);
  await expectStatus(await changeLevel("builders_guild"),409);
  await expectStatus(await changeLevel("palisade"),400);
  await expectStatus(await changeLevel("palisade","downgrade"),409);
  await expectStatus(await workplaceRoute.PATCH(request("/api/citizens",{citizenId:3,buildingId:null})),409);
  await expectStatus(await advance(plusDays(started.city.currentDate,9)),200);
  assert.equal(snapshot().city.palisadeLevel,0);
  await expectStatus(await advance(due),200);
  assert.equal(snapshot().city.palisadeLevel,1);
  assert(!guildTree("palisade").finish);
  await expectStatus(await changeLevel("builders_guild"), 200);
  await expectStatus(await changeLevel("palisade"), 409);
  assert.ok(guildTree("palisade").steps[1].requirement);
  const guildFinish = guildTree("builders_guild").finish;
  await expectStatus(await advance(guildFinish), 200);
  assert.equal(guildTree("fishery").steps[1].requirement, null);
  assert.ok(guildTree("fishery").steps[2].requirement);
  await expectStatus(await changeLevel("builders_guild", "downgrade"), 409);
  database.update(buildings).set({level:"level_1"}).where(eq(buildings.id,"residential")).run();
  await expectStatus(await changeLevel("fishery"), 200);
  await expectStatus(await changeLevel("builders_guild", "downgrade"), 409);
  await expectStatus(await changeLevel("fishery", "cancel_upgrade"), 200);
  await expectStatus(await changeLevel("palisade"), 200);
  await expectStatus(await changeLevel("builders_guild", "downgrade"), 409);
  assert.equal(snapshot().city.palisadeLevel,1);
  assert(!(await (await workplaceRoute.GET()).json()).assignment.locations.some(b=>b.id==="palisade"));
  await expectStatus(await advance(guildTree("palisade").finish),200);
  assert.equal(snapshot().city.palisadeLevel,2);
  await expectStatus(await changeLevel("palisade", "downgrade"), 200);
  await expectStatus(await changeLevel("builders_guild", "downgrade"), 200);
  reset();
  const sendGuard = citizenId => workplaceRoute.PATCH(request("/api/citizens", {citizenId,buildingId:"palisade"}));
  await expectStatus(await sendGuard(1),400);
  database.update(city).set({palisadeLevel:2, materials:500, gold:200, professionsEnabled:1}).run();
  const gateCount = workers => playerBuildings.PATCH(request("/api/buildings",{action:"set_workers",buildingId:"palisade",workers}));
  database.update(citizens).set({buildingId:null}).where(eq(citizens.id,1)).run();
  await expectStatus(await gateCount(1),200);
  assert.equal(snapshot().citizens.find(c=>c.id===1).buildingId,"palisade");
  await expectStatus(await gateCount(0),200);
  assert.equal(snapshot().citizens.find(c=>c.id===1).buildingId,null);
  const gateRoster = async () => (await (await workplaceRoute.GET()).json()).assignment.locations.find(b=>b.id==="palisade");
  assert.equal((await gateRoster()).capacity,4);
  for(const id of [1,2,3]) await expectStatus(await sendGuard(id),200);
  database.insert(citizens).values({id:11,firstName:"Gate",lastName:"Guard",age:23}).run();
  await expectStatus(await sendGuard(11),200);
  await expectStatus(await sendGuard(10),409);
  assert.equal((await gateRoster()).workers,4);
  test("Palisade popup follows staffing and level, including the city lock",()=>{
    const Palisade = require("../components/map/PalisadeModal.tsx").default;
    const {gatePost} = require("../lib/gates.ts");
    const render = (level,workers) => renderToStaticMarkup(React.createElement(Palisade,{
      guildTier:3,level,locked:true,freeWorkers:5,onClose:()=>{},gates:{...gatePost(level),workers,wageUnits:workers},
    }));
    assert.match(render(2,3),/Town safety \+5 points/);
    assert.match(render(2,4),/Town safety \+10 points/);
    assert.match(render(3,3),/Town safety \+10 points/);
    assert.match(render(3,4),/Town safety \+15 points/);
    assert.match(render(3,2),/disabled=""[^>]*title="Assignments locked"/);
    assert.deepEqual(require("../lib/game-data.ts").PALISADE_UPGRADES.map(u=>u.cost.gold),[60,120,200]);
  });
  test("gate guards earn wages and Guard XP independently of patrols",()=>{
    const state=snapshot();
    const report=buildEconomySnapshot(state);
    const gateRow=report.buildings.find(b=>b.id==="palisade");
    assert.deepEqual([gateRow.capacity,gateRow.assignedWorkers,gateRow.wages],[4,4,4]);
    assert.match(gateRow.service,/4\/4 guards.*\+10 town safety/);
    const next=simulateTime(state,"1492-01-02");
    assert.equal(next.citizens.find(c=>c.id===1).guardDays,1);
    assert.equal(next.rates.wages,5);
    state.citizens.find(c=>c.id===1).away=1;
    const reduced=buildEconomySnapshot(state).buildings.find(b=>b.id==="palisade");
    assert.match(reduced.service,/3\/4 guards.*\+5 town safety/);
    assert.equal(reduced.wages,3);
  });
  database.update(buildings).set({level:"level_2"}).where(eq(buildings.id,"builders_guild")).run();
  await expectStatus(await changeLevel("palisade"),409);
  database.update(buildings).set({level:"level_3"}).where(eq(buildings.id,"builders_guild")).run();
  staffGuild(15);
  await expectStatus(await changeLevel("palisade"),200);
  const walls = snapshot().city;
  assert.deepEqual([walls.palisadeLevel,walls.gold,walls.materials],[2,0,0]);
  assert.equal((await gateRoster()).workers,4);
  await expectStatus(await advance(plusDays(walls.currentDate,15)),200);
  assert.equal(snapshot().city.palisadeLevel,3);
  await expectStatus(await changeLevel("palisade"),400);
  await expectStatus(await changeLevel("builders_guild","downgrade"),409);
  await expectStatus(await changeLevel("palisade","downgrade"),200);
  assert.equal(snapshot().city.palisadeLevel,2);
  assert.equal((await gateRoster()).workers,4);
  await expectStatus(await changeLevel("palisade","downgrade"),200);
  assert.equal(await gateRoster(),undefined);
  assert(!snapshot().citizens.some(c=>c.buildingId==="palisade"));
  reset();
  database.update(city).set({professionsEnabled:1}).run();
  staffGuild();
  await expectStatus(await changeLevel("palisade"),200);
  const midway = simulateTime(snapshot(),"1492-01-03");
  assert.equal(midway.citizens.find(c=>c.id===3).constructionDays,31);
  const paid=snapshot().city;
  await expectStatus(await changeLevel("palisade","cancel_upgrade"),200);
  assert.deepEqual(snapshot().city,{...paid,gold:1000,materials:1000});
  assert(!guildTree("palisade").finish);
  await expectStatus(await changeLevel("fishery"),409);
  reset();
  const instant = (buildingId, expectedLevel, payment = "skip", expectedCost) =>
    adminBuildings.PATCH(request("/api/admin/buildings", { buildingId, action: "instant_upgrade", expectedLevel, payment, expectedCost }));
  const quote = guildTree("tavern").steps[1].cost;
  const treasury = snapshot().city;
  await expectStatus(await instant("tavern","level_1","pay",{gold:1,materials:1}),409);
  await expectStatus(await instant("tavern","level_1","paid"),409);
  await expectStatus(await instant("tavern","level_1","pay",quote),200);
  assert.deepEqual(snapshot().city,{...treasury,gold:treasury.gold-quote.gold,materials:treasury.materials-quote.materials});
  reset();
  staffGuild();
  await expectStatus(await changeLevel("palisade"),200);
  database.insert(schema.quests).values({id:900,title:"Find ale",description:"",dateAdded:"1492-01-01"}).run();
  database.update(buildings).set({upgradeQuestId:900}).where(eq(buildings.id,"tavern")).run();
  database.update(city).set({gold:0,materials:0}).run();
  const beforeInstant = snapshot().city;
  await expectStatus(await instant("tavern","level_1","pay",quote),400);
  await expectStatus(await instant("tavern","level_1"),200);
  await expectStatus(await instant("tavern","level_1"),409);
  test("GM override skips time, Guild, quest and costs without disturbing the current project",()=>{
    const tavern=snapshot().buildings.find(b=>b.id==="tavern");
    assert.equal(tavern.level,"level_2");
    assert.equal(tavern.goldPerDay,BUILDING_BLUEPRINTS.tavern.level_2.goldPerDay);
    assert.equal(tavern.upgradeQuestId,900);
    assert.deepEqual(snapshot().city,beforeInstant);
    assert(guildTree("palisade").finish);
  });
  await expectStatus(await instant("palisade","ruined","paid"),200);
  assert.deepEqual(snapshot().city,{...beforeInstant,palisadeLevel:1});
  assert(!guildTree("palisade").finish);
  await expectStatus(await instant("residential","level_3"),400);
  database.delete(schema.quests).where(eq(schema.quests.id,900)).run();
  reset();
  database.update(buildings).set({level:"level_2"}).where(eq(buildings.id,"residential")).run();
  await expectStatus(await changeLevel("residential"),409);
  database.update(buildings).set({level:"level_3"}).where(eq(buildings.id,"builders_guild")).run();
  database.update(city).set({gold:3000,materials:3000}).run();
  assert.equal(guildTree("builders_guild").steps.length,3);
  staffGuild();
  await expectStatus(await changeLevel("residential"),200);
  assert.equal(guildTree("residential"),undefined);
  const housingDue = snapshot().buildings.find(b=>b.id==="residential").upgradeEndDate;
  assert(housingDue);
  await expectStatus(await advance(housingDue),200);
  assert.equal(snapshot().buildings.find(b=>b.id==="residential").level,"level_3");
  assert.equal(require("../lib/resources.ts").cityConditions(snapshot().city,snapshot().buildings,100,0,0).housing.capacity,40);
  await expectStatus(await changeLevel("residential","downgrade"),200);
  assert.equal(snapshot().buildings.find(b=>b.id==="residential").level,"level_2");
  reset();
  {
    const { plots, readLand, planPlot, plotBeds, blockCapacity, plotLevel } = require("../lib/plots.ts");
    const start = data => require("../app/api/plots/route.ts").POST(request("/api/plots", data));
    const find = id => plots.find(p => p.id===id);
    const land = () => readLand(snapshot().city.plotState);
    const quote = (id,design="house") => {
      const {city, buildings, citizens} = snapshot();
      return {id,design,...planPlot(find(id),land(),city,withWorkforce(buildings,citizens,!!city.professionsEnabled,city.currentDate),design)};
    };
    test("starting houses use catalogue capacities",()=>{
      const {beds}=require("../lib/plots.ts");
      const initial={base:1,levels:{}};
      const counts=plots.filter(p=>p.original==="house").map(p=>beds(p,initial));
      counts.push(blockCapacity("level_1"));
      assert.deepEqual(counts.filter(Boolean).sort(),[2,2,2,2,4,4,4,4,4,6]);
      assert.equal(plotBeds(initial)+blockCapacity("level_1"),34);
      assert.equal(plotBeds(initial)+blockCapacity("level_2"),37);
      assert.equal(new Set(plots.map(p=>p.id)).size,plots.length);
      const {designAt,designs}=require("../lib/plots.ts");
      for(const p of plots.filter(p=>p.original==="house" && beds(p,initial))){
        assert.equal(beds(p,initial),designs[designAt(initial,p.id)].beds);
      }
      assert.equal(beds(find("01"),initial,3),8);
      assert.equal(beds(find("06"),initial,3),4);
      assert.equal(quote("02").target,undefined);
      assert.equal(beds(find("02"),{...initial,levels:{"02":2}}),9);
      assert.deepEqual([quote("01").gold,quote("01").materials],[24,12]);
      assert.deepEqual([quote("06").gold,quote("06").materials],[12,6]);
    });
    test("the entire expanded camp stays unavailable for new plots",()=>{
      const {cityGrid,halfWidth,halfHeight}=require("../lib/city-grid.ts");
      const camp={id:"settlers_camp",mapX:2993,mapY:2191,spriteSize:440,spriteHeight:392};
      const {sites,targets}=cityGrid([camp]);
      const cells=sites.get(camp.id);
      for(const [x,y] of [[-90,150],[200,-60],[490,55],[60,325],[360,280]]){
        const col=(camp.mapX+x)/halfWidth,row=(camp.mapY+y)/halfHeight;
        const covers=c=>c.i===Math.round((row+col)/2)&&c.j===Math.round((row-col)/2);
        assert(cells.some(covers));
        assert(!targets.some(t=>covers(t.cell)));
      }
    });
    test("gate staffing is separate from traffic and the last traveller closes the gate",()=>{
      const {Portcullises,gatePassage,SoulsGate}=require("../components/map/CityGates.tsx");
      const {GateStaff,GateWatch}=require("../components/map/Walkers.tsx");
      for(const level of [0,1,2,3]){
        const html=renderToStaticMarkup(React.createElement(Portcullises,{level}));
        assert.equal((html.match(/data-portcullis/g)||[]).length,level>=2?2:0);
        const wicket=renderToStaticMarkup(React.createElement(SoulsGate,{level,night:false,winter:false}));
        assert.equal(wicket.includes("data-souls-mask"),level>0);
        if(level)assert(wicket.includes(level===3?"souls-stone":"souls-wood"));
      }
      for(const value of [0,1,2,3,4]){
        const html=renderToStaticMarkup(React.createElement(GateStaff.Provider,{value},React.createElement(GateWatch,{night:false})));
        assert.equal((html.match(/data-resident="palisade"/g)||[]).length,value);
      }
      const state=new Map();
      const sounds=[];
      const door={isConnected:true,style:{setProperty:(k,v)=>state.set(k,v),removeProperty:k=>state.delete(k)}};
      const actor=()=>gatePassage({closest:()=>({querySelector:()=>door})},{moveGate:(_,opening,kind)=>sounds.push([opening,kind])});
      const first=actor(),second=actor();
      first(1168,746);
      second(1169,740);
      first(900,600);
      assert.equal(state.get("--lift"),"-100%");
      second();
      assert.equal(state.size,0);
      first(3405,680);
      second(3420,655);
      first();
      assert.equal(state.get("--swing"),"rotateY(-84deg)");
      second(3560,420);
      assert.deepEqual(sounds,[[true,"main"],[false,"main"],[true,"souls"],[false,"souls"]]);
      assert.equal(state.size,0);
    });
    test("houses without a painted chimney never emit smoke",()=>{
      const Smoke=require("../components/map/ChimneySmoke.tsx").default;
      for(const sprite of ["35","13","34","87"]){
        assert.equal(renderToStaticMarkup(React.createElement(Smoke,{sprite,width:200,height:200,night:false,light:false})),"");
      }
    });
    test("medium houses emit smoke at their painted chimney openings",()=>{
      const Smoke=require("../components/map/ChimneySmoke.tsx").default;
      for(const [sprite,width,height,x,y] of [["22",175,170,47,4],["42",230,274,56,93],["21",199,190,128,15]]){
        for(const scale of [1,.5]){
          const html=renderToStaticMarkup(React.createElement(Smoke,{sprite,width:width*scale,height:height*scale,night:false,light:false}));
          assert(html.includes(`left:${x*scale}px;top:${y*scale}px`));
          assert(!html.includes("<i "));
        }
      }
    });
    test("each farm variant grows crops on every fenced field",()=>{
      const {Town}=require("../components/map/Town.tsx");
      const {variantsFor}=require("../components/map/lot-art.ts");
      const id=plots.find(p=>p.original==="empty").id;
      for(const design of ["farm","farmM","farmL"])for(const variant of variantsFor(design)){
        const land={base:3,levels:{[id]:1},designs:{[id]:design},variants:{[id]:variant}};
        for(const crops of ["seedlings","grain","stubble",undefined]){
          const html=renderToStaticMarkup(React.createElement(Town,{land,crops,detailed:true,animated:true}));
          assert.equal((html.match(/class="mill-spin"/g)||[]).length,["71","76"].includes(variant)?2:0);
          assert.equal((html.match(/<canvas/g)||[]).length,crops?(design==="farmL" && variant==="84"?2:1):0);
        }
      }
    });
    test("town artwork is independent, cell ownership is unique, walls follow the completed level",()=>{
      const {cityGrid}=require("../lib/city-grid.ts");
      const {Walls,Town}=require("../components/map/Town.tsx");
      const atlas=require("../components/map/town-layout.json");
      const sites=[...snapshot().buildings, {id:"market",mapX:2820,mapY:1238,spriteSize:553,spriteHeight:398}];
      const {sites:grid}=cityGrid(sites);
      assert.equal([...grid.keys()].filter(id=>/^\d+$/.test(id)).length,23);
      assert(grid.get("market").length>9);
      const cells=[...grid.values()].flat().map(c=>c.i+","+c.j);
      assert.equal(cells.length,new Set(cells).size);
      for(const p of plots.filter(p=>p.original!=="empty")){
        assert.ok(fs.existsSync(path.join(root,"public/sprites/town/"+atlas[p.id].id+".webp")));
        assert.ok(fs.existsSync(path.join(root,"public/sprites/town/snow-"+p.id+".webp")));
      }
      const html=renderToStaticMarkup(React.createElement(Town,{land:{base:1,levels:{"29":0}},winter:true,night:false}));
      assert(!html.includes('data-town="29"'));
      assert(html.includes('data-town="13"'));
      for(const id of require("../lib/city-grid.ts").vacantHomes){
        assert(!html.includes('data-town="'+id+'"'));
        assert(!grid.has(id));
      }
      assert(!html.includes('map-background.webp'));
      for(const level of [0,1,2,3]){
        const wall=renderToStaticMarkup(React.createElement(Walls,{level}));
        if(!level)assert.equal(wall,"");
        else {
          assert(wall.includes("palisade-"+level+".webp"));
          assert(fs.existsSync(path.join(root,"public/sprites/palisade-"+level+".webp")));
        }
      }
    });
    staffGuild();
    const {plotProjects,constructionCapacity,checkConstruction}=require("../lib/plots.ts");
    const {splitRunners}=require("../components/map/builderRoutes.ts");
    test("restored walls send construction crews through the correct exit",()=>{
      const {builderRoute}=require("../components/map/builderRoutes.ts");
      const guild={mapX:3130,mapY:900,spriteSize:225,spriteHeight:205};
      for(const [district,x,y,gate] of [
        ["North Gate",3180,2340,[1281,680]],["South Gate",550,710,[428,273]],
        ["Beyond the Gate of Souls",3560,420,[1247,250]]]){
        for(const level of [1,2,3]){
          const path=builderRoute(guild,{mapX:x,mapY:y,spriteSize:130,spriteHeight:130},0,0,level,district);
          assert(path.some(([a,b])=>a===gate[0]&&b===gate[1]));
        }
      }
    });
    assert.deepEqual(splitRunners([15,3,2],10),[8,1,1]);
    assert.deepEqual(splitRunners([9,5],7),[5,2]);
    assert.deepEqual(splitRunners([2,8],0),[0,0]);
    database.update(buildings).set({level:"level_2"}).where(eq(buildings.id,"builders_guild")).run();
    await expectStatus(await changeLevel("fishery"),200);
    const capacity=()=>constructionCapacity(snapshot().city,withWorkforce(snapshot().buildings,snapshot().citizens,false),land());
    assert.equal(checkConstruction(capacity(),6,true),"strategic");
    assert.equal(quote("17").blocked,"crew");
    staffGuild(15);
    await expectStatus(await start(quote("17")),200);
    assert.equal(quote("24").blocked,"busy");
    await expectStatus(await changeLevel("fishery","cancel_upgrade"),200);
    const second=quote("24");
    await expectStatus(await start(second),200);
    assert.equal(plotProjects(land()).length,2);
    await expectStatus(await adminBuildings.PATCH(request("/api/admin/buildings",{buildingId:"plot-17",action:"cancel_upgrade",expectedDue:second.due})),200);
    assert.deepEqual(plotProjects(land()).map(p=>p.id),["24"]);
    await expectStatus(await start(quote("17")),200);
    await expectStatus(await advance(second.due),200);
    assert.equal(capacity().used,0);
    assert.deepEqual(land().levels,{"17":0,"24":0});
    reset();
    staffGuild();
    const {Unburied}=require("../components/map/Unburied.tsx");
    const shrouds=count=>renderToStaticMarkup(React.createElement(Unburied,{site:snapshot().buildings[0],count,night:false}));
    assert(!shrouds(0).includes("<img"));
    const outside=renderToStaticMarkup(React.createElement(Unburied,{count:3,night:true}));
    assert.equal(outside.match(/<img/g).length,3);
    assert(!outside.includes("NaN"));
    assert.equal(shrouds(4).match(/<img/g).length,4);
    for(let i=0;i<4;i++)assert(shrouds(4).includes("bodies-"+i+".webp"));
    const projects=require("../app/api/buildings/project/route.ts");
    const {cancellation}=require("../lib/project-actions.ts");
    const demolitionInfo=async id=>{
      const response=await projects.GET(request("/api/buildings/project?id="+id));
      await expectStatus(response.clone(),200);
      return response.json();
    };
    const beforePreview=snapshot();
    const houseInfo=await demolitionInfo("plot-01");
    assert.equal(houseInfo.before.capacity-houseInfo.after.capacity,4);
    const guardInfo=await demolitionInfo("barracks");
    assert(guardInfo.before.security>guardInfo.after.security);
    const fishingInfo=await demolitionInfo("fishery");
    assert(fishingInfo.before.food>fishingInfo.after.food);
    assert(fishingInfo.before.wages>fishingInfo.after.wages);
    assert.equal(fishingInfo.assigned,6);
    assert.deepEqual(snapshot(),beforePreview);
    await expectStatus(await projects.GET(request("/api/buildings/project?id=builders_guild")),409);
    const projectAction=(id,action,expected)=>projects.POST(request("/api/buildings/project",{id,action,expected}));
    const cancelQuote=id=>JSON.stringify(cancellation(snapshot().city,snapshot().buildings,id));
    for(const id of ["builders_guild","tower_of_talivar","palisade"]){
      assert(!require("../lib/project-actions.ts").canDemolish({id,level:"level_1"}));
      await expectStatus(await projectAction(id,"demolish","level_1"),409);
    }
    database.update(buildings).set({mapX:1783,mapY:1532,spriteSize:292,spriteHeight:294}).where(eq(buildings.id,"fishery")).run();
    const fishGrid=()=>require("../lib/plots.ts").lotGrid(snapshot().buildings,land(),"fishery");
    const oldCells=fishGrid().sites.get("fishery");
    assert.equal(oldCells.length,30);
    await expectStatus(await projectAction("fishery","demolish","level_1"),200);
    const stopDemo=cancelQuote("fishery");
    await expectStatus(await projectAction("fishery","cancel",stopDemo),200);
    assert.equal(snapshot().city.gold,1000);
    await expectStatus(await projectAction("fishery","cancel",stopDemo),409);
    await expectStatus(await projectAction("fishery","demolish","level_1"),200);
    await expectStatus(await advance("1492-01-02"),200);
    assert.equal(snapshot().buildings.find(b=>b.id==="fishery").level,"ruined");
    assert(!snapshot().citizens.some(c=>c.buildingId==="fishery"&&!c.draft));
    assert(!fishGrid().sites.has("fishery"));
    await expectStatus(await changeLevel("fishery"),409);
    assert(oldCells.some(c=>fishGrid().targets.some(t=>t.cell.i===c.i&&t.cell.j===c.j)));
    const newSite=fishGrid().free.find(s=>s.cell.x>2200);
    assert(newSite);
    const relocation=quote(newSite.id,"fishery");
    await expectStatus(await start(relocation),200);
    await expectStatus(await start(relocation),409);
    assert(fishGrid().sites.get("fishery").some(c=>c.i===newSite.cell.i&&c.j===newSite.cell.j));
    const staleQuote=cancelQuote("fishery");
    await expectStatus(await advance("1492-01-03"),200);
    await expectStatus(await projectAction("fishery","cancel",staleQuote),409);
    const partial=cancelQuote("fishery");
    const beforeStop=snapshot().city;
    const {elapsed,days,paidGold,paidMaterials}=JSON.parse(partial);
    assert.equal(elapsed,1);
    await expectStatus(await projectAction("fishery","cancel",partial),200);
    assert.equal(snapshot().city.gold,beforeStop.gold+Math.round(10*paidGold*(days-1)/days)/10);
    assert.equal(snapshot().city.materials,beforeStop.materials+Math.round(10*paidMaterials*(days-1)/days)/10);
    assert(!fishGrid().sites.has("fishery"));
    const retry=quote(newSite.id,"fishery");
    await expectStatus(await start(retry),200);
    await expectStatus(await advance(retry.due),200);
    const rebuiltFishery=snapshot().buildings.find(b=>b.id==="fishery");
    assert.equal(rebuiltFishery.level,"level_1");
    assert(rebuiltFishery.mapX>2000);
    reset();
    staffGuild();
    const tearDown=quote("17");
    assert.equal(tearDown.target,0);
    await expectStatus(await start({...tearDown,id:"99"}),404);
    await expectStatus(await start({...tearDown,id:"01"}),409);
    await expectStatus(await start({...tearDown,gold:5}),409);
    database.update(city).set({locked:1}).run();
    await expectStatus(await start(tearDown),423);
    database.update(city).set({locked:0,gold:0}).run();
    assert.equal(quote("17").gold,0);
    database.update(city).set({gold:1000}).run();
    await expectStatus(await start(tearDown),200);
    await expectStatus(await start(tearDown),409);
    await expectStatus(await changeLevel("builders_guild"),409);
    assert.equal(snapshot().city.gold,1000-tearDown.gold);
    await expectStatus(await timeRoute.GET(request("/api/admin/time?newDate="+tearDown.due)),200);
    assert.equal(plotLevel(find("17"),land()),-1);
    await expectStatus(await advance(tearDown.due),200);
    assert.equal(plotLevel(find("17"),land()),0);
    await expectStatus(await start(tearDown),409);
    const {lotGrid,designs}=require("../lib/plots.ts");
    const cleared=lotGrid(snapshot().buildings,land(),"house");
    assert(!cleared.sites.has("17"));
    assert.equal(planPlot(find("17"),land(),snapshot().city,snapshot().buildings),null);
    const rebuilt=cleared.free.find(s=>s.cell.i===60 && s.cell.j===2).id;
    const build = quote(rebuilt);
    await expectStatus(await start(build),200);
    assert.equal(plotBeds(land()),28);
    await expectStatus(await advance(build.due),200);
    assert.equal(plotBeds(land()),30);
    await expectStatus(await start(quote(rebuilt)),409);
    database.update(buildings).set({level:"level_3"}).where(eq(buildings.id,"builders_guild")).run();
    for (const [level,total] of [[2,31],[3,32]]){
      const upgrade=quote(rebuilt);
      await expectStatus(await start(upgrade),200);
      await expectStatus(await advance(upgrade.due),200);
      assert.equal(plotBeds(land()),total);
      assert.equal(plotLevel(find(rebuilt),land()),level);
    }
    await expectStatus(await start(tearDown),409);
    const {cityGrid}=require("../lib/city-grid.ts");
    const free = cityGrid(snapshot().buildings).free;
    const vacant=quote(free[0].id);
    assert(!cityGrid(snapshot().buildings,[vacant.id]).free.some(site=>site.id===vacant.id));
    await expectStatus(await start(vacant),200);
    const stop=expectedDue=>adminBuildings.PATCH(request("/api/admin/buildings",{buildingId:"plot-"+vacant.id,action:"cancel_upgrade",expectedDue}));
    await expectStatus(await stop("stale"),409);
    await expectStatus(await stop(vacant.due),200);
    assert.equal(land().project,undefined);
    assert.equal(plotLevel(find(vacant.id),land()),0);
    await expectStatus(await start(vacant),200);
    await expectStatus(await advance(vacant.due),200);
    assert.equal(plotBeds(land()),34);
    const neighbour=free.find(s=>s.id!==vacant.id &&
      Math.abs(s.cell.i-free[0].cell.i)<3 && Math.abs(s.cell.j-free[0].cell.j)<3);
    assert(neighbour);
    const overlap=quote(neighbour.id);
    assert.equal(overlap.blocked,"changed");
    await expectStatus(await start(overlap),409);
    assert.equal(land().project,undefined);
    assert.equal(land().levels[vacant.id],1);
    const populated=renderToStaticMarkup(React.createElement(require("../components/map/Town.tsx").Town,{land:land()}));
    assert(!populated.includes("NaN"));
    assert.match(populated,/town\/\d+\.webp/);
    const {tentCount}=require("../components/map/SettlersCamp.tsx");
    assert.deepEqual([0,5,6,18,500].map(tentCount),[0,1,2,4,9]);
    for(const action of ["upgrade","instant_upgrade","downgrade"]){
      await expectStatus(await adminBuildings.PATCH(request("/api/admin/buildings",{buildingId:"settlers_camp",action})),409);
    }
    reset();
    staffGuild();
    database.update(city).set({gold:3000,materials:3000,food:3000,hiddenBuildings:'["barge_yard"]'}).run();
    database.insert(buildings).values({id:"barge_yard",name:"Barge Yard",level:"ruined",mapX:2457,mapY:1715,spriteSize:300,spriteHeight:285}).run();
    const {variantsFor,lotArt:previewArt}=require("../components/map/lot-art.ts");
    assert(!variantsFor("houseL").includes("16"));
    // A taller house behind a neighbour must stay behind during construction.
    const scaffold=previewArt("P1","house",1,true)[0];
    for(const key of ["house","houseM","houseL"]){
      for(const variant of variantsFor(key)){
        const pieces=previewArt("P1",key,1,false,variant);
        if(pieces.length===1){
          assert.equal(pieces[0].depth,scaffold.depth);
          assert(pieces[0].depth-14<scaffold.depth);
        }
      }
    }
    for(const key of ["farm","farmM","farmL"]){
      const ids=variantsFor(key);
      assert.equal(new Set(ids).size,3);
      for(const variant of ids){
        const pieces=previewArt("P1",key,1,false,variant);
        assert.equal(pieces[0].sprite,"/sprites/town/"+variant+".webp");
        assert(pieces.length<=2);
      }
    }
    const gridFor=key=>lotGrid(snapshot().buildings,land(),key);
    assert(!gridFor("house").sites.has("barge_yard"));
    assert(gridFor("yard").free.length>0);
    assert(gridFor("yard").free.every(p=>p.zone==="Waterfront"));
    const interior=gridFor("house").free.find(s=>s.zone==="Town Centre");
    assert(interior);
    for(const key of ["farm","farmM","farmL"]){
      const grid=gridFor(key);
      assert(grid.free.length>0);
      assert(grid.free.every(s=>["North Gate","South Gate","Beyond the Gate of Souls"].includes(s.zone)));
      assert.equal(quote(interior.id,key).blocked,"changed");
      await expectStatus(await start(quote(interior.id,key)),409);
    }
    let expectedBeds=28, farmCount=0;
    for(const key of ["houseM","houseL","farm","farmM","farmL","yard"]){
      const site=gridFor(key).free[0];
      assert(site);
      const project=quote(site.id,key);
      if(key.startsWith("farm"))project.variant=variantsFor(key)[2];
      if(key==="houseM"){
        await expectStatus(await start({...project,variant:"11"}),400);
        project.variant="43";
      }
      await expectStatus(await start({...project,gold:0}),409);
      await expectStatus(await start(project),200);
      assert.equal(require("../lib/gates.ts").farmPosts(snapshot().city.plotState).length,farmCount);
      const name=key==="yard"?"barge_yard":site.id;
      const [w,h]=designs[key].size;
      const cells=gridFor("house").sites.get(name);
      assert.equal(new Set(cells.map(c=>c.i)).size,w);
      assert.equal(new Set(cells.map(c=>c.j)).size,h);
      assert.equal(cells.length,w*h);
      if(key==="houseM"||key==="farm"){
        const finish=expectedDue=>adminBuildings.PATCH(request("/api/admin/buildings",{buildingId:"plot-"+name,action:"finish_plot",expectedDue}));
        const before=snapshot().city;
        await expectStatus(await finish("1490-01-01"),409);
        await expectStatus(await finish(project.due),200);
        await expectStatus(await finish(project.due),409);
        const after=snapshot().city;
        assert.deepEqual([after.gold,after.materials,after.currentDate],[before.gold,before.materials,before.currentDate]);
        assert.equal(require("../components/map/lot-art.ts").lotArt(name,key,1,true)[0].sprite,"/sprites/plot-construction.webp");
      }else await expectStatus(await advance(project.due),200);
      assert.equal(gridFor("house").sites.get(name).length,w*h);
      if(key==="houseM"){
        assert.equal(land().variants[name],"43");
        const {lotArt}=require("../components/map/lot-art.ts");
        assert.equal(lotArt(name,key,1,false,land().variants[name])[0].sprite,"/sprites/town/43.webp");
        assert.deepEqual(lotArt(name,key,1,false,"43"),lotArt("P1",key,3,false,"43"));
      }
      expectedBeds+=designs[key].beds;
      if(designs[key].food){assert.equal(land().variants[name],project.variant);farmCount++;}
      assert.equal(plotBeds(land()),expectedBeds);
      assert.equal(require("../lib/gates.ts").farmPosts(snapshot().city.plotState).length,farmCount);
      assert(!gridFor("house").free.some(x=>x.id===site.id));
      if(key==="yard")await expectStatus(await start(project),409);
    }
    const state=snapshot();
    assert.equal(state.buildings.find(b=>b.id==="barge_yard").level,"level_1");
    assert(!JSON.parse(state.city.hiddenBuildings).includes("barge_yard"));
    const economy=buildEconomySnapshot(state);
    const tomorrow=require("../lib/harptos.ts").addDays(state.city.currentDate,1);
    assert.equal(economy.rates.food,simulateTime(state,tomorrow).rates.food);
    const farms=economy.buildings.filter(b=>b.id.startsWith("farm-")).sort((a,b)=>a.capacity-b.capacity);
    assert.deepEqual(farms.map(b=>[b.capacity,b.production.food,b.wages]),[[1,0,0],[2,0,0],[3,0,0]]);
    database.update(city).set({professionsEnabled:1}).run();
    database.update(citizens).set({farmingDays:5}).where(eq(citizens.id,1)).run();
    const assignFarmer=(citizenId,buildingId)=>workplaceRoute.PATCH(request("/api/citizens",{citizenId,buildingId}));
    await expectStatus(await assignFarmer(1,farms[0].id),200);
    await expectStatus(await assignFarmer(2,farms[0].id),409);
    const staffed=buildEconomySnapshot(snapshot());
    const row=staffed.buildings.find(b=>b.id===farms[0].id);
    assert.equal(row.wages,1);
    assert.equal(row.production.food,Math.round(2*(100+staffed.morale))/100);
    const day=simulateTime(snapshot(),tomorrow);
    assert.equal(day.rates.food,staffed.rates.food);
    assert.equal(day.citizens.find(c=>c.id===1).farmingDays,6);
    await expectStatus(await assignFarmer(1,null),200);
    assert.equal(buildEconomySnapshot(snapshot()).buildings.find(b=>b.id===farms[0].id).production.food,0);
    assert.equal(simulateTime(state,tomorrow,0).rates.foodFromBuildings,0);
    await expectStatus(await assignFarmer(1,farms[0].id),200);
    const farmId=farms[0].id.slice(5);
    const farmInfo=await demolitionInfo("plot-"+farmId);
    assert.equal(farmInfo.assigned,1);
    assert(farmInfo.before.food>farmInfo.after.food);
    for(const id of [farmId,"01"]){
      const current=snapshot();
      const plan=planPlot(find(id),land(),current.city,current.buildings,"house",true);
      assert.equal(plan.target,0);
      await expectStatus(await start({id,...plan,clearLevel:1}),200);
      await expectStatus(await advance(plan.due),200);
      assert(!gridFor("house").sites.has(id));
      assert.equal(plotLevel(find(id),land()),0);
    }
    assert.equal(snapshot().citizens.find(c=>c.id===1).buildingId,null);
    assert(gridFor("farm").free.some(site=>site.id===farmId));

  }
  reset();
  staffGuild();
  await expectStatus(await changeLevel("builders_guild"),200);
  const afterPayment = snapshot().city;
  await expectStatus(await instant("builders_guild","level_1","paid"),200);
  const finishedGuild=snapshot().buildings.find(b=>b.id==="builders_guild");
  assert.deepEqual(snapshot().city,afterPayment);
  assert.deepEqual([finishedGuild.level,finishedGuild.upgradeEndDate,finishedGuild.upgradePrevLevel,finishedGuild.upgradeBuildersCount],["level_2",null,null,null]);
  test("adjacent level warnings match map sprite fallbacks",()=>{
    const {missingSpriteWarning}=require("../lib/building-sprites.ts");
    const images=["/sprites/buildings/tavern-level_1.png"];
    assert.equal(missingSpriteWarning("tavern","level_1",images),"");
    assert.match(missingSpriteWarning("tavern","level_2",images),/level_2.png.*level_1.png/);
    assert.match(missingSpriteWarning("tavern","ruined",images),/placeholder/);
  });
  reset();
  test("Lathander grants morale and recovery instead of food",()=>{
    const {BUILDING_BLUEPRINTS,producesResources}=require("../lib/game-data.ts");
    const {recoveryPercent,templeService}=require("../lib/traits.ts");
    const {cityConditions}=require("../lib/resources.ts");
    const {translate}=require("../lib/translate.ts");
    const old=new Database(":memory:");
    old.exec("CREATE TABLE buildings(id TEXT,level TEXT,food_per_day REAL)");
    for(const [tier,legacy,bonus,chance] of [[1,2,5,60],[2,4,10,80],[3,7,20,95]]){
      const level="level_"+tier;
      old.prepare("INSERT INTO buildings VALUES('temple',?,?)").run(level,legacy);
      const temple={id:"temple",level,...BUILDING_BLUEPRINTS.temple[level]};
      assert.equal(temple.foodPerDay,0);
      assert.equal(producesResources(temple),false);
      assert.equal(cityConditions(snapshot().city,[temple],0,0,0).moraleModifier,bonus);
      assert.equal(recoveryPercent(level),chance);
      assert.equal(translate.pl(templeService(level,bonus)),`+${bonus} do morale · ${chance}% szans na wyleczenie`);
    }
    old.exec("INSERT INTO buildings VALUES('temple','level_1',1),('fishery','level_1',2),('temple','level_1',9)");
    old.exec(fs.readFileSync(path.join(root,"drizzle/migrations/0056_temple_service.sql"),"utf8"));
    old.exec(fs.readFileSync(path.join(root,"drizzle/migrations/0057_temple_legacy_yield.sql"),"utf8"));
    assert.deepEqual(old.prepare("SELECT food_per_day FROM buildings ORDER BY rowid").pluck().all(),[0,0,0,0,2,9]);
    old.close();
  });
  test("palisade safety adds to guards even with ruined barracks and caps at 99%", () => {
    const { townSafety } = require("../lib/game-data.ts");
    assert.deepEqual([0,1,2,3].map(n=>townSafety("level_1", 3,n,40).total), [48,53,53,58]);
    assert.equal(townSafety("ruined", 3,2,40,3,4).total,10);
    assert.equal(townSafety("level_2", 0,1,40).total,5);
    assert.equal(townSafety("level_3", 15,2,40).total,99);
  });
  test("balance migration keeps custom farm revenue and accounts for legacy debt", () => {
    for (const [level, income, expected] of [["ruined",0,0],["level_1",0,3],["level_2",0,6],["level_3",0,10],["level_3",2.5,2.5]]) {
      const old = new Database(":memory:");
      old.exec("CREATE TABLE city(gold REAL); INSERT INTO city VALUES (-5); CREATE TABLE buildings(id TEXT,level TEXT,gold_per_day REAL)");
      old.prepare("INSERT INTO buildings VALUES ('pinchwit_farm',?,?)").run(level,income);
      old.exec(fs.readFileSync(path.join(root,"drizzle/migrations/0031_economy_balance.sql"),"utf8"));
      assert.deepEqual(old.prepare("SELECT * FROM city").get(),{gold:-5,debt_days:1,food_shortage:0,last_patrol:null});
      assert.equal(old.prepare("SELECT gold_per_day FROM buildings").get().gold_per_day,expected);
      old.close();
    }
  });
  test("only missing graves reduce morale, including when there is no cemetery", () => {
    const { cityConditions } = require("../lib/resources.ts");
    for (const dead of [0,9,10,11,36]) {
      const penalties = ["ruined","level_1","level_2","level_3"].map(level =>
        cityConditions(snapshot().city,[{id:"graveyard",level}],0,dead,0).housing.gravePenalty);
      assert.deepEqual(penalties,[0,10,20,35].map(cap => Math.min(40,5*Math.max(0,dead-cap))));
    }
  });
  test("guard proficiency affects patrol and a larger barracks preserves existing crews", () => {
    const { townSafety } = require("../lib/game-data.ts");
    const levels = ["level_1","level_2","level_3"];
    assert.deepEqual(levels.map(l=>townSafety(l,5,0,40).total),[80,80,80]);
    assert.deepEqual(levels.map(l=>townSafety(l,10,0,40).total),[80,90,90]);
    const guard=snapshot().citizens.find(c=>c.id===10);
    const patrol=(level,days,count)=>{
      const crew=Array.from({length:count},(_,i)=>({...guard,id:i,guardDays:days,traits:[{id:"team_player"}]}));
      const [b]=withWorkforce([{id:"barracks",level}],crew,true);
      return townSafety(level,b.workers,0,40,b.effectiveWorkers).total;
    };
    assert.deepEqual(levels.map(l=>patrol(l,0,5)),[76,76,76]);
    assert(patrol("level_1",60,3)>patrol("level_1",0,3));
  });
  test("population scales patrol coverage while palisade strength stays fixed",()=>{
    const { townSafety }=require("../lib/game-data.ts");
    assert.deepEqual([20,40,60,80,120].map(n=>townSafety("level_1",3,0,n).total),[64,48,38,32,24]);
    assert.deepEqual([40,60,80].map(n=>townSafety("level_1",5,0,n).total),[80,64,53]);
    assert.equal(townSafety("level_2",6,2,80,6,4).total,74);
    assert.equal(townSafety("level_1",0,2,0,0,4).total,10);
    assert.equal(townSafety("level_3",15,2,20).total,99);
  });
  test("settled patrol and Economy use present residents only and retain the prior watch",()=>{
    const {buildEconomySnapshot}=require("../lib/economy.ts");
    const state=snapshot();
    state.city={...state.city,professionsEnabled:1,palisadeLevel:1};
    state.citizens=Array.from({length:83},(_,i)=>({...state.citizens[0],id:i+1,buildingId:i<3?"barracks":null,
      guardDays:5,draft:i===80?1:0,status:i===81?"dead":"healthy",away:i===82?1:0}));
    const watch=s=>buildEconomySnapshot(s).buildings.find(b=>b.id==="barracks").service;
    assert.match(watch(state),/37%.*80 residents/);
    const first=simulateTime(state,"1492-01-02");
    assert.equal(first.city.lastPatrol,32);
    first.citizens.slice(40,80).forEach(c=>c.away=1);
    assert.match(watch(first),/53%.*40 residents/);
    assert.equal(first.city.lastPatrol,32);
    assert.equal(simulateTime(first,"1492-01-03").city.lastPatrol,48);
  });
  test("settled patrol, debt and hunger agree for one jump and daily steps", () => {
    const { addDays } = require("../lib/harptos.ts");
    const { buildEconomySnapshot } = require("../lib/economy.ts");
    const state=snapshot();
    state.city={...state.city,gold:0,food:0,professionsEnabled:1};
    state.citizens=state.citizens.filter(c=>c.id===10);
    state.buildings=state.buildings.filter(b=>["barracks","residential"].includes(b.id));
    const first=simulateTime(state,"1492-01-02");
    assert.equal(first.city.lastPatrol,28);
    assert.equal(first.city.foodShortage,0.2);
    assert.equal(first.city.food,0);
    assert.equal(first.city.debtDays,1);
    assert.equal(buildEconomySnapshot(first).morale,-30);
    const second=simulateTime(first,"1492-01-03");
    assert.equal(second.city.lastPatrol,31);
    assert.equal(buildEconomySnapshot(second).morale,-35);
    const settled=simulateTime({...first,city:{...first.city,food:0.2,gold:1}},"1492-01-03");
    assert.equal(settled.city.foodShortage,0);
    assert.equal(settled.city.debtDays,0);
    assert.equal(buildEconomySnapshot(settled).morale,0);
    const month=simulateTime(state,"1492-01-31");
    let step=state;
    for(let i=0;i<30;i++)step=simulateTime(step,addDays(step.city.currentDate,1));
    assert.deepEqual(month.city,step.city);
    assert.equal(buildEconomySnapshot(month).morale,-60);
  });
  test("farm feed stays fixed across morale, partial days and automatic goat sales", () => {
    for(const [tier,income,feed] of [[1,3,2],[2,6,4],[3,10,7]]) {
      const level="level_"+tier;
      const farm={...BUILDING_BLUEPRINTS.pinchwit_farm[level],level,id:"pinchwit_farm",workers:0,notableWorkers:1};
      for(const morale of [-100,0,40]) {
        const day=calculateDailyRates([farm],0,0,0,morale,100,0);
        assert.equal(day.food,-feed);
        assert.equal(day.gold,Math.round(income*(100+morale))/100);
        assert.equal(calculateDailyRates([farm],0,0,0,morale,0,0).gold,0);
      }
    }
  });
  reset();
  database.update(city).set({gold:0,food:0,professionsEnabled:1}).run();
  database.delete(citizens).where(require("drizzle-orm").ne(citizens.id,10)).run();
  database.delete(buildings).where(eq(buildings.id,"tavern")).run();
  const shortagePreview=await (await timeRoute.GET(new NextRequest("http://localhost/api/admin/time?newDate=1492-01-03"))).json();
  assert.equal(shortagePreview.foodShortage,0.2);
  assert.equal(snapshot().city.debtDays,0);
  await expectStatus(await advance("1492-01-03"),200);
  assert.equal(snapshot().city.foodShortage,shortagePreview.foodShortage);
  assert.equal(snapshot().city.debtDays,2);
  assert.equal(snapshot().city.lastPatrol,31);
  await expectStatus(await require("../app/api/admin/resources/route.ts").POST(request("/",{moraleTo:1,reason:"Festival"})),200);
  assert.equal(snapshot().city.gold,-2);
  assert.equal(snapshot().city.debtDays,2);
  const marketRoute=require("../app/api/market/route.ts");
  database.insert(buildings).values({id:"market",name:"Market",level:"level_3"}).run();
  const trade=(action,amount)=>marketRoute.POST(request("/",{action,resource:"materials",amount}));
  await expectStatus(await trade("sell",5),200);
  assert.equal(snapshot().city.gold,2);
  assert.equal(snapshot().city.debtDays,0);
  await expectStatus(await trade("buy",1),200);
  assert.equal(snapshot().city.gold,0);
  await expectStatus(await trade("sell",1),400);
  reset();
  test("camp reduces only the housing penalty, without adding homes or cancelling storm effects", () => {
    const { cityConditions } = require("../lib/resources.ts");
    const town = {...snapshot().city,plotState:JSON.stringify({base:1,levels:{}}),stormActive:1};
    for (const [level,penalty] of [["ruined",20],["level_1",15],["level_2",10],["level_3",5]]) {
      const sites=[{id:"settlers_camp",level},{id:"residential",level:"level_1"}];
      assert.equal(cityConditions(town,sites,60,0,0).effectiveMorale,-20-penalty);
      assert.equal(cityConditions(town,sites,30,0,0).effectiveMorale,-20);
      assert.equal(cityConditions(town,sites,35,0,0).effectiveMorale,-20-Math.ceil(4*penalty/35));
      assert.equal(cityConditions({...town,plotState:null},sites.slice(0,1),30,0,0).effectiveMorale,-20-penalty);
    }
    assert.equal(cityConditions(town,[],0,0,0).effectiveMorale,-20);
  });
  test("a quarter unhoused reaches the camp cap while smaller shortages ease gradually",()=>{
    const { cityConditions } = require("../lib/resources.ts");
    const town = {...snapshot().city,plotState:JSON.stringify({base:1,levels:{}}),morale:-9,stormActive:1};
    const sites = [{id:"settlers_camp",level:"level_1"},{id:"residential",level:"level_1"}];
    const morale = n => cityConditions(town,sites,n,0,0).effectiveMorale;
    assert.deepEqual([34,35,39,44,45,46,90].map(morale),[-29,-31,-37,-43,-44,-44,-44]);
    for(const [level,penalty] of [["ruined",20],["level_1",15],["level_2",10],["level_3",5]]) {
      sites[0].level=level;
      assert.equal(morale(46),-29-penalty);
    }
  });
  test("camp retains shelter until completion and upgrades in both simulation and economy", () => {
    const { buildEconomySnapshot } = require("../lib/economy.ts");
    const state=snapshot();
    state.city.plotState=JSON.stringify({base:0,levels:{}});
    state.buildings=state.buildings.filter(b=>b.id!=="residential");
    state.buildings.push({...state.buildings[0],id:"settlers_camp",level:"level_1",upgradeEndDate:"1492-01-02"});
    for(let i=0;i<40;i++) state.citizens.push({...state.citizens[0],id:1000+i,buildingId:null});
    const before=buildEconomySnapshot(state).rates.effectiveMorale;
    const after=simulateTime(state,"1492-01-02");
    assert.equal(after.rates.effectiveMorale,before);
    assert.equal(buildEconomySnapshot(after).rates.effectiveMorale,before+5);
    assert.equal(simulateTime(after,"1492-01-03").rates.effectiveMorale,before+5);
    after.city.hiddenBuildings='["settlers_camp"]';
    assert.equal(buildEconomySnapshot(after).rates.effectiveMorale,before-5);
  });
  test("helpers add output without duplicating the proprietor or paying absent workers", () => {
    const people=snapshot().citizens;
    for (const [id,resource,amount] of [["tavern","gold",2],["pinchwit_farm","food",5],["smithy","materials",4]]) {
      const plans=BUILDING_BLUEPRINTS[id];
      assert.deepEqual(Object.values(plans).map(s=>s.workersMax),id==="pinchwit_farm" ? [0,0,2,4] : [0,0,1,2]);
      const {goldPerDay,foodPerDay,matsPerDay}=plans.level_2;
      const site={id,level:"level_2",goldPerDay,foodPerDay,matsPerDay};
      const crew=[people[0],people[3],people[6]].map(c=>({...c,buildingId:id,farmingDays:5,craftingDays:5}));
      const staffed=withWorkforce([site],crew,true);
      assert.equal(citizenRoleLabel(crew[0]),{tavern:"Helper",pinchwit_farm:"Farmer",smithy:"Crafter"}[id]);
      const rates=calculateDailyRates(staffed,0);
      assert.equal(rates.wages,1);
      const base=calculateDailyRates(withWorkforce([site],[crew[1]],true),0);
      assert.equal(rates[resource]-base[resource],amount-(resource==="gold"?1:0));
      assert.equal(calculateDailyRates(staffed,0,0,0,0,0).wages,1);
      assert.equal(calculateDailyRates([{...staffed[0],upgradeEndDate:"1492-01-05"}],0).wages,0);
    }
  });
  test("helper shifts reveal traits, apply wages and respect Lucky and partial production", () => {
    const { luckyDay } = require("../lib/traits.ts");
    const state = snapshot();
    let id=1;
    while (id<10000 && !luckyDay(id,state.city.currentDate)) id++;
    assert(id<10000);
    const helper={...state.citizens[0],id,buildingId:"smithy",craftingDays:5,race:"halfling",traits:[{id:"greedy",days:2,revealed:false}]};
    const site={...state.buildings[0],id:"smithy",level:"level_2",matsPerDay:10,foodPerDay:0};
    const sites=withWorkforce([site],[helper],true,state.city.currentDate);
    const rates=calculateDailyRates(sites,0,0,0,0,50);
    assert.equal(rates.materials,9);
    assert.equal(rates.wages,1.2);
    const result=simulateTime({...state,buildings:[site],citizens:[helper]},"1492-01-02");
    assert.equal(result.citizens[0].traits[0].revealed,true);
  });
  await expectStatus(await changeWorkplace("tavern"),409);
  database.update(buildings).set({level:"level_2",goldPerDay:10}).where(eq(buildings.id,"tavern")).run();
  await expectStatus(await changeWorkplace("tavern"),200);
  const secondHelper = () => workplaceRoute.PATCH(request("/api/citizens",{citizenId:2,buildingId:"tavern"}));
  await expectStatus(await secondHelper(),409);
  database.update(buildings).set({level:"level_3",goldPerDay:16}).where(eq(buildings.id,"tavern")).run();
  await expectStatus(await secondHelper(),200);
  for (const remaining of [1,0]) {
    await expectStatus(await adminBuildings.PATCH(request("/",{buildingId:"tavern",action:"downgrade"})),200);
    assert.equal(database.select().from(buildings).where(eq(buildings.id,"tavern")).get().workers,remaining);
    assert.equal(database.select().from(citizens).where(eq(citizens.id,2)).get().buildingId,null);
    assert.equal(database.select().from(citizens).where(eq(citizens.id,1)).get().buildingId,remaining ? "tavern" : null);
  }
  reset();
  test("the yard migration removes legacy flat income without replacing custom DM rates",()=>{
    const old=new Database(":memory:");
    old.exec("CREATE TABLE buildings(id TEXT,level TEXT,gold_per_day REAL)");
    for(const [tier,income] of [[1,6],[2,12],[3,20],[2,8]]) {
      old.prepare("INSERT INTO buildings VALUES ('barge_yard',?,?)").run("level_"+tier,income);
    }
    old.exec(fs.readFileSync(path.join(root,"drizzle/migrations/0033_barge_yard_crew.sql"),"utf8"));
    assert.deepEqual(old.prepare("SELECT gold_per_day FROM buildings ORDER BY rowid").pluck().all(),[0,0,0,8]);
    old.close();
  });
  const craftState=(id,tier,count,materials,days=5)=>{
    const state=snapshot();
    const level="level_"+tier;
    const {goldPerDay,matsPerDay,foodPerDay}=BUILDING_BLUEPRINTS[id][level];
    const site={...state.buildings[0],id,name:id,level,goldPerDay,matsPerDay,foodPerDay,notableWorkers:0,workers:count};
    const workers=Array.from({length:count},(_,i)=>({...state.citizens[0],id:i+1,race:"human",buildingId:id,craftingDays:days}));
    return {city:{...state.city,materials,professionsEnabled:1},buildings:[site,state.buildings.find(b=>b.id==="residential")],citizens:workers};
  };
  test("closed workplaces lose output and morale until a worker returns", () => {
    for (const id of ["tavern", "smithy", "pinchwit_farm", "aubreys_shoppe"]) {
      const state=craftState(id,2,1,100,5);
      state.citizens[0].away=1;
      state.buildings[0].goldPerDay=10;
      const report=buildEconomySnapshot(state);
      const day=simulateTime(state,"1492-01-02");
      assert.equal(report.buildings.find(b=>b.id===id).status,"closed");
      assert.equal(report.outlook[10].gold,state.city.gold);
      assert.equal(report.morale,0);
      assert.equal(day.rates.buildingMoraleBonus,0);
      assert.deepEqual([day.gold,day.materials,day.food],[0,0,id==="pinchwit_farm"?-4:0]);
      state.citizens[0].away=0;
      state.citizens[0].role="notable";
      const reopened=buildEconomySnapshot(state);
      assert.equal(reopened.morale,id==="tavern"?10:0);
      assert.equal(reopened.rates.gold,id==="tavern"?11:10);
    }
  });
  test("tavern, smithy and yard share Crafting with no extra radar axis",()=>{
    const {TRADES,tradeForBuilding}=require("../lib/trades.ts");
    assert.equal(TRADES.length,6);
    for(const id of ["tavern","smithy","barge_yard"]){
      assert.equal(tradeForBuilding(id).id,"crafting");
      const state=craftState(id,2,1,100,4);
      const next=simulateTime(state,"1492-01-02");
      assert.equal(next.citizens[0].craftingDays,5);
      if(id==="tavern"){
        assert.equal(next.rates.goldFromWorkers,1.8);
        assert.equal(simulateTime(next,"1492-01-03").rates.goldFromWorkers,2);
      }
    }
  });
  test("shipwrights need opening stock, earn wages and cannot duplicate income through notables",()=>{
    for (const tier of [1,2,3]){
      const n=tier*2;
      assert.equal(BUILDING_BLUEPRINTS.barge_yard["level_"+tier].workersMax,n);
      const state=craftState("barge_yard",tier,n,2*n);
      state.citizens.push({...state.citizens[0],id:99,role:"notable"});
      const day=simulateTime(state,"1492-01-02");
      assert.equal(day.gold,n*(3+tier));
      assert.equal(day.materials,-2*n);
      assert.equal(day.city.materials,0);
      assert.equal(day.citizens[0].craftingDays,6);
      const idle=simulateTime(day,"1492-01-03");
      assert.equal(idle.gold,-n);
      assert.equal(idle.citizens[0].craftingDays,6);
      assert.equal(idle.citizens[0].craftingIdleDays,1);
      const empty=simulateTime({...state,citizens:state.citizens.slice(-1)},"1492-01-02");
      assert.equal(empty.gold,0);assert.equal(empty.materials,0);
    }
  });
  test("short shifts, material shortage, protected morale and outlook use the same shipyard costs",()=>{
    const {buildEconomySnapshot}=require("../lib/economy.ts");
    const state=craftState("barge_yard",1,2,2);
    const limited=simulateTime(state,"1492-01-02");
    assert.deepEqual([limited.gold,limited.materials,limited.citizens[0].practiceCredits.crafting],[3,-2,55]);
    const quarter=simulateTime(state,"1492-01-02",25);
    assert.deepEqual([quarter.gold,quarter.materials],[0.5,-1]);
    const paused=simulateTime(state,"1492-01-02",0);
    assert.deepEqual([paused.gold,paused.materials],[-2,0]);
    const report=buildEconomySnapshot(state);
    const row=report.buildings.find(b=>b.id==="barge_yard");
    assert.equal(row.trade,"Crafting");assert.equal(row.category,"production");
    assert.deepEqual(row.production,{gold:3,materials:-2,food:0});
    assert.equal(report.outlook[10].gold,simulateTime(state,"1492-01-11").city.gold);
    assert.equal(report.outlook[30].materials,0);
    state.city.morale=-50;
    state.citizens.forEach(c=>c.traits=[{id:"stubborn",days:5,revealed:true}]);
    assert.equal(simulateTime(state,"1492-01-02").gold,3);
  });
  test("materials produced during a day supply the following shift only",()=>{
    const state=craftState("barge_yard",1,1,0);
    state.buildings.push(craftState("smithy",1,0,0).buildings[0]);
    state.citizens.push({...state.citizens[0],id:99,buildingId:"smithy",role:"notable"});
    const one=simulateTime(state,"1492-01-02");
    const two=simulateTime(one,"1492-01-03");
    assert.deepEqual([one.gold,one.materials,two.gold,two.materials],[-1,5,4,3]);
    assert.deepEqual(two.city,simulateTime(state,"1492-01-03").city);
    state.buildings[0].upgradeEndDate="1492-01-04";
    assert.equal(simulateTime(state,"1492-01-03").gold,0);
  });
  test("full farms cover feed and wages with two or four trained helpers",()=>{
    for(const [level,count,gold,food] of [["level_2",2,4,6],["level_3",4,6,13]]){
      const id="pinchwit_farm";
      const site={...BUILDING_BLUEPRINTS[id][level],id,level};
      const crew=Array.from({length:count},(_,i)=>({...snapshot().citizens[0],id:i+1,buildingId:id,farmingDays:5}));
      const rates=calculateDailyRates(withWorkforce([site],crew,true),0);
      assert.deepEqual([rates.wages,rates.gold,rates.food],[count,gold,food]);
    }
  });
  test("farming and crafting proficiency scale only helper output",()=>{
    for(const [id,field,resource,each] of [["pinchwit_farm","farmingDays","food",5],["smithy","craftingDays","materials",4]]){
      const {goldPerDay,foodPerDay,matsPerDay}=BUILDING_BLUEPRINTS[id].level_2;
      const site={id,level:"level_2",goldPerDay,foodPerDay,matsPerDay};
      const base=resource==="food"?foodPerDay:matsPerDay;
      for(const [days,efficiency] of [[0,0.9],[5,1],[60,1.15]]){
        const helper={...snapshot().citizens[0],buildingId:id,[field]:days};
        const rates=calculateDailyRates(withWorkforce([site],[helper],true),0);
        assert.equal(rates[resource],Math.round((base+each*efficiency)*100)/100);
        assert.equal(rates.gold,goldPerDay-1);
        assert.equal(calculateDailyRates(withWorkforce([site],[helper],false),0)[resource],base+each);
      }
    }
  });
  database.update(city).set({professionsEnabled:1}).run();
  for(const [id,workerId] of [["pinchwit_farm",1],["smithy",2]]){
    const {goldPerDay,foodPerDay,matsPerDay}=BUILDING_BLUEPRINTS[id].level_2;
    database.insert(buildings).values({id,name:id,level:"level_2",goldPerDay,foodPerDay,matsPerDay}).run();
    database.update(citizens).set({buildingId:id,farmingDays:4,craftingDays:4}).where(eq(citizens.id,workerId)).run();
  }
  await expectStatus(await advance("1492-01-08"),200);
  const trained=snapshot();
  const farmer=trained.citizens.find(c=>c.id===1);
  const crafter=trained.citizens.find(c=>c.id===2);
  assert.deepEqual([farmer.farmingDays,farmer.craftingDays,crafter.farmingDays,crafter.craftingDays],[11,3,3,11]);
  for (const trade of ["Crafting","Farming"]) assert(database.select().from(townRecords).all().some(r=>r.description.includes("Trained in "+trade)));
  test("farm and smithy training pauses when slots are unavailable",()=>{
    for(const worker of [farmer,crafter]){
      const site=trained.buildings.find(b=>b.id===worker.buildingId);
      for(const changes of [{level:"level_1"},{upgradeEndDate:"1492-01-11"}]){
        const result=simulateTime({...trained,buildings:[{...site,...changes}],citizens:[worker]},"1492-01-09");
        assert.deepEqual(experienceOf(result.citizens[0]),experienceOf(worker));
      }
    }
  });
  reset();
  test("deceased citizens share one graveyard label regardless of past assignments", () => {
    const { citizenLocationLabel } = require("../lib/names.ts");
    for (const buildingName of ["Graveyard", null, "Fishery"]) {
      assert.equal(citizenLocationLabel({status:"dead",buildingName,away:1}),"Buried at Graveyard");
    }
  });
  test("Polish campaign text keeps original English and resolves links at translated offsets", () => {
    const { linkQuests } = require("../lib/quest-mentions.ts");
    const q = {title:"Missing Patrol", description:"Ask Torver.", descriptionPl:"Torver wie, co się stało."};
    const [linked] = linkQuests([q],[{id:1,firstName:"Torver",lastName:"Emberforge"}],false);
    assert.equal(linked.mentions.descriptionPl[0].start,0);
    assert.equal(linked.mentions.description[0].start,4);
    assert.equal(en.questDescription(q),q.description);
    assert.equal(pl.questDescription(q),q.descriptionPl);
    assert.equal(pl.record("quest",'Quest added: "Missing Patrol".'),"Dodano zadanie „Zaginiony patrol”.");
    assert.equal(pl("Chief Fisherman"), "Szef rybaków");
    assert.equal(pl("+17.5/day"), "+17,5/dzień");
    assert.equal(en("+17.5/day"), "+17.5/day");
  });
  test("quest references prefer full names, skip ambiguity and preserve punctuation", () => {
    const { linkQuests } = require("../lib/quest-mentions.ts");
    const residents = [
      {id:1,firstName:"Torver",lastName:"Emberforge"},
      {id:2,firstName:"Lia",lastName:"Hill"},
      {id:3,firstName:"Lia",lastName:"O'Brien"},
      {id:4,firstName:"Żaneta",lastName:"Kruk",concealed:1},
      {id:5,firstName:"Ari",lastName:"Stone",draft:1},
    ];
    const quest = {title:"Torver’s Anvil",description:"Lia, Lia O’Brien, Torver  Emberforge, Torver! XTorver. Żaneta Kruk, Ari."};
    const [player] = linkQuests([quest],residents,false);
    assert.deepEqual(player.mentions.title,[{start:0,end:6,id:1}]);
    assert.deepEqual(player.mentions.description.map(m=>[m.id,quest.description.slice(m.start,m.end)]),
      [[3,"Lia O’Brien"],[1,"Torver  Emberforge"],[1,"Torver"]]);
    assert.deepEqual(linkQuests([quest],residents,true)[0].mentions.description.map(m=>m.id),[3,1,1,4,5]);
  });
  reset();
  {
    const createQuest = require('../app/api/admin/quests/route.ts').POST;
    const editQuest = require('../app/api/admin/quests/[id]/route.ts').PATCH;
    const initialCity = database.select().from(city).get();
    const copy = {description:'A broken wheel.',descriptionPl:'Pęknięte koło.',objective:'Repair it.',
      objectivePl:'Naprawcie koło.',reward:'A favour',rewardPl:'Przysługa'};
    const created = await (await createQuest(request('/api/admin/quests',{title:'Cart',...copy}))).json();
    const id = created.quest.id;
    const patch = body => editQuest(request('/api/admin/quests/'+id,body),{params:Promise.resolve({id:String(id)})});
    const read = () => database.select().from(schema.quests).where(eq(schema.quests.id,id)).get();
    for (const [field,text] of Object.entries(copy)) assert.equal(read()[field],text);
    await expectStatus(await patch({rewardPl: '  25 sztuk złota  ',objectivePl:'Dostarczcie koło.',descriptionPl:'Koło zaginęło.'}),200);
    await expectStatus(await patch({reward:42}),400);
    await expectStatus(await patch({status:'completed'}),200);
    test('DM can edit Polish quest details independently without triggering a payout', () => {
      const q = read();
      assert.equal(q.rewardPl,'25 sztuk złota');
      assert.equal(q.objectivePl,'Dostarczcie koło.');
      assert.equal(q.descriptionPl,'Koło zaginęło.');
      assert.equal(q.description,copy.description);
      assert.equal(q.objective,copy.objective);
      assert.equal(q.reward,copy.reward);
      assert.equal(q.status,'completed');
      assert.deepEqual(database.select().from(city).get(),initialCity);
    });
  }
  reset();
  database.delete(schema.quests).run();
  database.update(citizens).set({firstName:"Torver", lastName:"Stone"}).where(eq(citizens.id,1)).run();
  database.update(citizens).set({firstName:"Hidden", concealed:1}).where(eq(citizens.id,2)).run();
  database.insert(schema.quests).values([
    {id:1,title:"Torver's Anvil",description:"Ask Torver Stone.",dateAdded:"1492-01-01",expiresAfterDays:2},
    {id:2,title:"Secret Plan",description:"Spoiler",dateAdded:"1492-01-01",draft:1},
    {id:3,title:"Other quest",description:"Unrelated",dateAdded:"1492-01-01"},
  ]).run();
  database.insert(townRecords).values({gameDate:"1492-01-01",realTs:"now",type:"time_advance",
    description:"+3.141 gold · Torver Stone, Hidden, TORVER’S  ANVIL and Secret Plan."}).run();
  dm = false;
  const gazetteRequest = () => recordsRoute.GET(new NextRequest('http://localhost/api/records?links=1')).then(r=>r.json());
  const gazette = await gazetteRequest();
  test("Gazette links visible people and complete quest titles after formatting", () => {
    const record = gazette.records[0];
    const text = require("../lib/resource-display.ts").displayRecord(record);
    assert.deepEqual(record.mentions.map(m=>[m.kind || "citizen", m.id, text.slice(m.start,m.end)]),
      [["citizen",1,"Torver Stone"],["quest",1,"TORVER’S  ANVIL"]]);
    assert.deepEqual(gazette.quests.map(q=>q.id),[1]);
    const QuestText = require("../components/hud/QuestText.tsx").default;
    const markup = renderToStaticMarkup(React.createElement(QuestText,{text, mentions:record.mentions,onQuest:()=>{}}));
    assert.match(markup,/View citizen profile">Torver Stone<\/button>/);
    assert.match(markup,/View quest">TORVER’S  ANVIL<\/button>/);
    const {QuestDetails} = require("../components/hud/QuestBoardOverlay.tsx");
    const renderQuest = cityDate => renderToStaticMarkup(React.createElement(QuestDetails,{quest:gazette.quests[0],cityDate,onClose:()=>{}}));
    assert.match(renderQuest("1492-01-02"),/1 day left/);
    assert.match(renderQuest("1492-01-02"),/data-urgent="true".*lucide-hourglass/);
    const untimed = {...gazette.quests[0], expiresAfterDays:null};
    assert.doesNotMatch(renderToStaticMarkup(React.createElement(QuestDetails,{quest:untimed,cityDate:"1492-01-02",onClose:()=>{}})),/lucide-hourglass/);
    assert.match(renderQuest("1492-01-03"),/Expired quest/);
    assert.match(renderQuest("1492-01-03"),/View citizen profile">Torver Stone/);
  });
  dm = true;
  const dmGazette = await gazetteRequest();
  test("Gazette respects DM visibility and skips duplicate quest titles", () => {
    assert.equal(dmGazette.records[0].mentions.length,4);
    const {linkGazette} = require("../lib/quest-mentions.ts");
    const [quest] = gazette.quests;
    const record = {description:'Quest added: "Torver’s Anvil".',type:"quest"};
    assert.equal(linkGazette([record],[quest,{...quest,id:4}],[],false).records[0].mentions.length,0);
    assert.equal(linkGazette([record],[quest],[],false).records[0].mentions[0].kind,"quest");
  });
  await require('./test-traits.cjs')({database,reset,snapshot,setDm: value=>{dm=value;},test,request,expectStatus});
  const playerBuild=require('../app/api/buildings/upgrade/route.ts');
  const {playerUpgrade}=require('../lib/player-upgrade.ts');
  for(const id of ['tavern','palisade']){
    reset();dm=false;
    database.update(city).set({locked:0,palisadeLevel:0}).run();
    database.update(buildings).set({level:'level_2',workers:14}).where(eq(buildings.id,'builders_guild')).run();
    for(let i=11;i<24;i++)database.insert(citizens).values({id:i,firstName:'Builder',lastName:String(i),age:30,buildingId:'builders_guild',constructionDays:29}).run();
    const before=snapshot();
    const {quote}=playerUpgrade(before.city,before.buildings,id,true);
    const start=data=>playerBuild.POST(request('/api/buildings/upgrade',data));
    database.update(city).set({locked:1}).run();
    await expectStatus(await start(quote),423);
    database.update(city).set({locked:0}).run();
    await expectStatus(await start({...quote,gold:0}),409);
    assert.equal(snapshot().city.gold,before.city.gold);
    await expectStatus(await start(quote),200);
    await expectStatus(await start(quote),409);
    assert.equal(snapshot().city.gold,before.city.gold-quote.gold);
    assert.equal(snapshot().city.materials,before.city.materials-quote.materials);
    assert.equal(snapshot().buildings.find(b=>b.id===(id==='palisade'?'palisade_project':id)).upgradeEndDate,quote.due);
    assert.equal(database.select().from(townRecords).all().length,1);
  }
  console.log(`Passed ${checks} trait, trade, skill decay, guard duty, family, admin permission, profile, economy, resource history and MCP checks.`);
  sql.close();
})().catch(error=>{console.error(error);process.exitCode=1;});

// Sound sources follow production state and camera focus.
{
  const {citySources, spatialMix, bayMix, canopyMix, musicUrl} = require('../lib/city-audio');
  const sites = ['tavern','market','lumberyard','builders_guild','fishery','residential','pinchwit_farm','settlers_camp','temple']
    .map(id=>({id,level:'level_1',workers:2,notableWorkers:0,mapX:100,mapY:100,spriteSize:200}));
  const sounds = (night,hidden=[]) => citySources(sites,hidden,night).map(s=>s.sound).sort();
  assert.deepEqual(sounds(false),['camp','fountain','goats','homes','tavern','temple']);
  assert.deepEqual(sounds(true),['camp','fountain','revelry','temple']);
  sites[0].workers=0;
  sites[1].upgradeEndDate='tomorrow';
  assert.deepEqual(sounds(true,['temple']),['camp']);
  assert.ok(sounds(false).includes('builders'));
  sites[3].workers=0;
  assert.ok(!sounds(false).includes('builders'));
  const focus={x:500,y:300,volume:.5};
  const far={x:0,y:0,width:1000,height:600,scale:1,fit:1};
  const near={...far,x:-1500,y:-900,scale:4};
  const {audioZoom,ambienceGain}=require('../lib/city-audio');
  assert.equal(ambienceGain(audioZoom(far)),.4);
  assert.equal(ambienceGain(audioZoom(near)),.65);
  assert.equal(ambienceGain(.5),.525);
  assert.ok(ambienceGain(.25)>.4 && ambienceGain(.25)<.525);
  assert.ok(spatialMix(near,focus).gain>spatialMix(far,focus).gain);
  assert.equal(spatialMix(far,{...focus,x:850}).gain,0);
  assert.ok(spatialMix(far,{...focus,x:850},1.55).gain>0);
  assert.ok(spatialMix(near,{...focus,x:450},.73).gain < spatialMix(near,{...focus,x:450}).gain);
  assert.ok(spatialMix(near,{...focus,x:450}).pan<0);
  assert.ok(bayMix(near,[focus]).gain > bayMix(far,[focus]).gain);
  assert.equal(bayMix(near,[{x:100,y:100}]).gain,0);
  assert.equal(bayMix(near,[focus,focus]).gain,bayMix(near,[focus]).gain);
  const grove = {...near, x:500-4*4096*460/900, y:300-4*2806*555/617};
  assert.ok(canopyMix(grove).gain > canopyMix(near).gain);
  assert.ok(canopyMix({...grove,x:grove.x+250}).pan > 0);
  assert.ok(fs.existsSync(path.join(root,"public/audio/leaves.mp3")));
  assert.equal(musicUrl("automatic"),"/audio/theme.mp3");
  assert.equal(musicUrl("custom.mp3"),"/api/music/custom.mp3");
  console.log("City audio checks passed");
}

{
  const {drawLine} = require('../lib/city-audio');
  const {walkerCandidates, daytimeWalkers} = require('../lib/walkers');
  for (const lines of [['only'], ['one', 'two'], ['a','b','c','d','e']]) {
    let history = [];
    for (let cycle = 0; cycle < 10; cycle++) {
      const previous = history.at(-1);
      for (let i=0; i<lines.length; i++) {
        const next = drawLine(lines, history);
        if (!i && lines.length > 1) assert.notEqual(next.line, previous);
        history = next.history;
      }
      assert.deepEqual([...history].sort(), lines);
    }
  }
  assert.equal(drawLine(['a','b','c'], ['a','b','deleted']).line, 'c');
  const base = {role:'citizen',firstName:'Ann',lastName:'Grey',status:'healthy',age:26,race:'human',gender:'female'};
  const residents = [{}, {firstName:'Kid',age:8}, {firstName:'Old',age:90}, {firstName:'Tom',gender:'male'},
    {firstName:'Guard',buildingId:'barracks'}, {away:1}, {draft:1}, {concealed:1}, {status:'dead'},
    {buildingId:'fishery'}, {buildingId:'market'}, {role:'notable',walkingSprite:'galio'}].map(c=>({...base,...c}));
  const candidates = walkerCandidates(residents,['fishery'],['market']);
  assert.deepEqual(candidates.adult.map(c=>c.name),['Ann Grey','Tom Grey']);
  assert.deepEqual(candidates.child.map(c=>c.name),['Kid Grey']);
  assert.deepEqual(candidates.elder.map(c=>c.name),['Old Grey']);
  assert.deepEqual(candidates.barracks.map(c=>c.name),['Guard Grey']);
  assert.ok(!candidates.market && !candidates.fishery);
  assert.equal(daytimeWalkers(residents,[],[]).walkerProfiles.galio.name,'Ann Grey');
  const owner = {...base, role:'notable', firstName:'Ailon', lastName:'Malwyn', walkingSprite:'ailon', buildingId:'tavern'};
  test("Ordinary citizens share voice pools by occupation and gender",()=>{
    const {citizenLines,citizenVoice}=require("../lib/citizen-voices");
    const lines=citizenLines(require("../lib/map-assets").mapAssets);
    for(const [role,gender,voice] of [
      ["elder","male","elder"],["adult","female","female"],["adult","male","worker-male"],["barracks","male","guard-male"],
      ["builders_guild","female","worker-female"],["lumberyard","male","worker-male"],
      ["market","male","worker-male"],["fishery","female","worker-female"]
    ]){
      const key=citizenVoice(role,gender,lines);
      assert.equal(key,"citizen:"+voice);
      assert(lines[key].length>=2);
      assert(lines[key].every(path=>path.startsWith("citizens/"+voice+"-")));
    }
    assert.equal(citizenVoice("child","female",lines),undefined);
    assert.equal(citizenVoice("tavern","male",lines),undefined);
  });
  test("Each voiced notable has five playable map lines matched by sprite",()=>{
    const {mapAssets}=require('../lib/map-assets');
    const posts={ailon:"tavern", brina:"market", torver:"smithy"};
    const cast=["ailon","brina","galio","grizzelda","gustaf","hazz","merrygold","pinchwit","silla","sundrin","torver","valdi"];
    const {walkerLines}=daytimeWalkers(cast.map((sprite,id)=>({
      ...owner,id,walkingSprite:sprite,buildingId:posts[sprite]??null,
    })),[],[]);
    for(const sprite of cast){
      const paths=[1,2,3,4,5].map(n=>"notable/"+sprite+"_"+n+".mp3");
      assert.deepEqual(walkerLines[sprite],paths);
      for(const line of paths) assert(mapAssets.includes("/audio/"+line));
    }
  });
  assert.deepEqual(daytimeWalkers([owner],[],[]).walkers,['ailon']);
  for (const change of [{away:1}, {buildingId:null}, {buildingId:'market'}, {status:'dead'}]) {
    assert.deepEqual(daytimeWalkers([{...owner,...change}],[],[]).walkers,[]);
  }
  assert.deepEqual(daytimeWalkers([owner],[],['tavern']).walkers,[]);
  assert.deepEqual(daytimeWalkers(residents.map(c=>({...c,away:1})),[],[]).walkerLines,{});
  console.log("Walker voice and tooltip checks passed");
}
