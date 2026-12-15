/* eslint-disable @typescript-eslint/no-require-imports -- Uses the in-memory campaign fixture from test-trades. */
const assert = require("node:assert/strict");
const { eq } = require("drizzle-orm");
const { city, citizens, population, citizenParents, townRecords } = require("../lib/schema.ts");
const { foodBudget, efficiencyBonus, decayInterval, wageFactor, luckyDay, recoveryPercent, workplaceAccident, TRAIT_IDS, RACES } = require("../lib/traits.ts");
const { simulateTime } = require("../lib/simulateTime.ts");
const { withWorkforce } = require("../lib/trades.ts");
const { calculateDailyRates, dailyCrewTotals } = require("../lib/resources.ts");
const { roster } = require("../lib/roster.ts");
const { buildEconomySnapshot } = require("../lib/economy.ts");
const traitsRoute = require("../app/api/admin/citizens/[id]/traits/route.ts");
const time = require("../app/api/admin/time/route.ts");
const profiles = require("../app/api/citizens/route.ts");
const { renderToStaticMarkup } = require("react-dom/server");
const React = require("react");
const TraitSection = require("../components/hud/CitizenTraits.tsx").default;
const traits = (...ids) => ids.map(id => ({ id, days: 0, revealed: false }));

module.exports = async function testTraits({ database, reset, snapshot, setDm, test, request, expectStatus }) {
  reset();
  database.update(city).set({ professionsEnabled: 1 }).run();
  const state = snapshot();
  const resident = (id, ...ids) => ({...state.citizens[0], id, traits: traits(...ids)});
  const fish = state.buildings.find(b => b.id === "fishery");
  test("34 traits, including eight inherited traits", () => {
    assert.equal(RACES.length, 8);
    assert.equal(TRAIT_IDS.length, 26);
  });
  test("Gnomish Ingenuity boosts the whole crew once and requires a present gnome", () => {
    const gnome = { ...resident(1), race: "gnome" };
    const partner = resident(2);
    const output = crew => withWorkforce([fish], crew, false)[0].effectiveWorkers;
    assert.equal(output([gnome]), 1.05);
    assert.equal(output([gnome, partner]), 2.1);
    assert.equal(output([gnome, { ...partner, race: "gnome" }]), 2.1);
    assert.equal(output([{ ...gnome, away: 1 }, partner]), 1);
    assert.equal(output([{ ...gnome, role: "notable" }, partner]), 1.05);
    assert.equal(output([{ ...gnome, racialOverride: "human" }, partner]), 2);
  });
  test("Stubborn ignores morale only on personal output, including tieflings and partial days", () => {
    const workers = [{...resident(1,"stubborn"),race:"tiefling"}, resident(2)];
    const sites = withWorkforce([{...fish, foodPerWorker:10, foodPerDay:2}],workers,false);
    for (const morale of [-50,0,50]) {
      const rates = calculateDailyRates(sites,0,0,0,morale,50);
      assert.equal(rates.food,5+6*(1+morale/100));
      assert.equal(rates.wages,2);
    }
  });
  test("Sickly reduces recovery by ten points at all restored temple levels", () => {
    const levels = ["ruined","level_1","level_2","level_3"];
    assert.deepEqual(levels.map(level=>recoveryPercent(level)),[0,60,80,95]);
    assert.deepEqual(levels.map(level=>recoveryPercent(level,resident(1,"sickly"))),[0,50,70,85]);
  });
  test("individual food is based on race, age and appetite", () => {
    const people = [resident(1,"light_eater"), resident(2,"glutton"), resident(3,"gourmand"),
      resident(4,"survivalist"), {...resident(5),age:10}, {...resident(6),age:77},
      {...resident(7),away:1}, {...resident(8),status:"dead"}, {...resident(9),draft:1}];
    people[0].race = "elf";
    people[2].race = "dwarf";
    const food = foodBudget(people, [fish]);
    assert.deepEqual([...food.portions.values()],[0.075,0.4,0.375,0,0.1,0.15]);
    assert.equal(food.total,1.1);
  });
  test("economic modifiers apply before discovery, cap at 25%, and exclude the affected worker's own aura", () => {
    const crew = [resident(1, "hardworking", "perfectionist", "team_player"), resident(2, "inspiring"), resident(3, "inspiring")];
    const bonus = (c, team=crew) => efficiencyBonus(c, team, "fishery", 1, true);
    assert.equal(bonus(crew[0]),23);
    assert.equal(bonus({...crew[0],race:"lizardfolk"}),25);
    assert.equal(bonus(crew[1],[crew[1]]),0);
    assert.equal(bonus(resident(1,"lazy"),[resident(2,"troublemaker")]),-8);
    assert.equal(bonus(resident(1,"mercenary","gourmand"),[]),20);
    assert.equal(efficiencyBonus({...resident(1),race:"dwarf"},[],"builders_guild",null,false),10);
    assert.deepEqual(["frugal","greedy","mercenary"].map(id=>wageFactor(resident(1,id))),[0.8,1.2,1.5]);
  });
  test("Lone Wolf scales with regular slot occupancy, including each threshold", () => {
    const wolf = resident(1, "lone_wolf");
    for (const [occupancy, expected] of [[0,15],[0.25,15],[0.26,10],[0.5,10],[0.51,5],[0.75,5],[0.76,0],[1,0],[null,0]]) {
      assert.equal(efficiencyBonus(wolf, [wolf], "fishery", occupancy, false), expected);
    }
    const crew = [wolf, {...resident(2), away:1}, {...resident(3), role:"notable"}];
    const site = {...fish, level:"level_1"}; // five regular slots
    const output = people => withWorkforce([site], people, false)[0].effectiveWorkers;
    assert.equal(output(crew), 1.15);
    assert.equal(output([...crew, resident(4)]), 2.1);
  });
  test("building preview and day settlement agree on adjusted wages", () => {
    const stats = require("../lib/game-data.ts").BUILDING_BLUEPRINTS.fishery[fish.level];
    const crew = [resident(1), {...resident(2,"greedy"), firstName:"Irena"},
      {...resident(3,"mercenary"), away:1}, {...resident(4,"greedy"), role:"notable"}];
    const [building] = withWorkforce([{...fish, wagePerWorker:2}], crew, true);
    assert.equal(dailyCrewTotals(building, stats).wages, 4.4);
    assert.equal(calculateDailyRates([building],0,0,0,-40,0).wages, 4.4);
  });
  test("tiefling morale resistance and halfling rolls respect partial production", () => {
    const person = {...resident(1, "greedy"),race:"tiefling",fishingDays:5};
    const b = withWorkforce([fish],[person],true);
    assert.equal(calculateDailyRates(b,0,0,0,-40,50).food,1.2);
    assert.equal(calculateDailyRates(b,0,0,0,-40,0).wages,1.2);
    const date="1492-01-01";
    let lucky=1;
    while(lucky<1000 && !luckyDay(lucky,date)) lucky++;
    assert(lucky<1000);
    const halfling={...person,id:lucky,race:"halfling"};
    assert.equal(withWorkforce([fish],[halfling],true,date)[0].effectiveWorkers,2);
  });
  test("trade experience accumulates fractions, bonuses never depend on roster order", () => {
    const a=resident(1,"competitive","quick_learner");
    const b={...resident(2,"mentor"),fishingDays:40};
    const c={...resident(3,"mentor","slow_learner"),race:"half-elf"};
    const simulate = team => simulateTime({...state,citizens:team},"1492-01-05").citizens;
    const result = simulate([a,b,c]);
    assert.equal(result[0].fishingDays,11);
    assert.equal(result[0].practiceCredits.fishing,40);
    assert.equal(result[2].practiceCredits.fishing,20);
    assert.deepEqual(result,simulate([c,b,a]).reverse());
    assert.equal(decayInterval({...a,race:"elf"}),14);
    assert.equal(decayInterval({...a,race:"half-elf"}),10);
    assert.equal(decayInterval(resident(1,"good_memory")),14);
    assert.equal(decayInterval(resident(1,"forgetful")),4);
  });
  test("real family and crew links, no stacking or away bonus", () => {
    database.insert(citizenParents).values({parentId:1,childId:2}).run();
    database.update(citizens).set({ traits:traits("family","provider","cook") }).where(eq(citizens.id,1)).run();
    database.update(citizens).set({ buildingId:"fishery" }).where(eq(citizens.id,2)).run();
    const crew = roster().filter(c => c.id<=2);
    assert.equal(foodBudget(crew,[fish]).portions.get(2),0.153);
    assert.equal(efficiencyBonus(crew[0],crew,"fishery",0.5,false),10);
    crew[0].away=1;
    assert.equal(foodBudget(crew,[fish]).portions.get(2),0.2);
  });
  reset();
  database.update(city).set({ professionsEnabled: 1 }).run();
  const update = (ids, extra={}) => traitsRoute.PATCH(request("/",{
    expected:[],expectedOverride:null, racialOverride:null, traits: ids.map(id=>({id,revealed:false})), ...extra,
  }), {params:Promise.resolve({id:"1"})});
  setDm(false);
  await expectStatus(await update(["mentor"]),401);
  setDm(true);
  for (const ids of [["unknown"],["mentor","mentor"],["greedy","frugal"],["mentor","family","cook","provider"]]) {
    await expectStatus(await update(ids),400);
  }
  await expectStatus(await update(["hardworking","greedy","glutton"],{racialOverride:"lizardfolk"}),200);
  await expectStatus(await update([]),409);
  setDm(false);
  const read = async () => (await (await profiles.GET()).json()).citizens.find(c => c.id===1);
  const hidden = await read();
  test("undiscovered traits affect the economy without disclosing their names", () => {
    assert.deepEqual(hidden.traits,[]);
    assert.equal(hidden.dailyFood,0.4);
    assert.equal(hidden.dailyWage,1.2);
    const markup=renderToStaticMarkup(React.createElement(TraitSection,{citizen:hidden}));
    assert(markup.includes("Natural Hunter") && markup.includes("Undiscovered") && !markup.includes("Greedy"));
    const report=buildEconomySnapshot(snapshot());
    assert(!JSON.stringify(report).includes("Hardworking"));
    assert.deepEqual(report.rates.food,simulateTime(snapshot(),"1492-01-02").rates.food);
  });
  const start = snapshot();
  test("absences, shutdowns, hidden identities and zero production", () => {
    for(const changes of [{away:1},{draft:1},{status:"injured"},{status:"dead"},{buildingId:null}]) {
      const current = structuredClone(start);
      Object.assign(current.citizens[0],changes);
      assert.equal(simulateTime(current,"1492-01-05").citizens[0].traits[0].days,0);
    }
    const concealed=structuredClone(start);
    concealed.citizens[0].concealed=1;
    assert.equal(simulateTime(concealed,"1492-01-05").discoveries.length,0);
    assert.equal(simulateTime(start,"1492-01-02",0).citizens[0].traits[0].days,0);
  });
  const advance=async newDate=>{
    setDm(true);
    await expectStatus(await time.POST(request("/",{newDate})),200);
    setDm(false);
    return read();
  };
  assert.deepEqual((await advance("1492-01-04")).traits.map(t=>t.id),["hardworking"]);
  assert.deepEqual((await advance("1492-01-08")).traits.map(t=>t.id),["hardworking","greedy"]);
  assert.equal((await advance("1492-01-15")).traits.length,3);
  test("discoveries are dated once, persisted and identical in preview and commit", () => {
    const result=simulateTime(start,"1492-01-15");
    assert.deepEqual(snapshot().citizens,result.citizens);
    assert.equal(snapshot().city.food,result.city.food);
    assert.deepEqual(database.select().from(townRecords).where(eq(townRecords.type,"trait")).all().map(r=>r.gameDate),
      ["1492-01-04","1492-01-08","1492-01-15"]);
    assert.equal(start.citizens[0].traits[0].days,0);
  });
  reset();
  const day = "1492-01-01";
  let id = 100;
  while (id < 10000 && (!workplaceAccident(resident(id,"clumsy"),day,100) || workplaceAccident(resident(id,"clumsy"),day,50))) id++;
  assert(id < 10000);
  database.update(citizens).set({id, traits:traits("clumsy")}).where(eq(citizens.id,1)).run();
  const original = snapshot();
  const expected = simulateTime(original,"1492-01-03");
  test("Clumsy accidents resolve once after work and respect partial days and absences", () => {
    assert.equal(expected.accidents.length,1);
    assert.equal(expected.accidents[0].date,"1492-01-02");
    for (const percent of [0,50]) assert.equal(simulateTime(original,"1492-01-02",percent).accidents.length,0);
    for (const changes of [{away:1},{draft:1},{status:"injured"},{traits:[]},{buildingId:null}]) {
      const copy=structuredClone(original);
      Object.assign(copy.citizens.find(c=>c.id===id),changes);
      assert.equal(simulateTime(copy,"1492-01-02").accidents.length,0);
    }
    const first = simulateTime(original,"1492-01-02");
    assert.deepEqual(simulateTime(first,"1492-01-03").city,expected.city);
  });
  setDm(true);
  const preview = await (await time.GET(request("/?newDate=1492-01-03",{}))).json();
  assert.deepEqual(preview.accidents,expected.accidents);
  assert.equal(snapshot().citizens.find(c=>c.id===id).status,"healthy");
  await expectStatus(await time.POST(request("/",{newDate:"1492-01-03"})),200);
  test("advancing time persists injuries, releases slots and logs the accident without revealing the trait", () => {
    const saved=snapshot();
    const injured=saved.citizens.find(c=>c.id===id);
    assert.equal(injured.status,"injured");
    assert.equal(injured.buildingId,null);
    assert.equal(saved.buildings.find(b=>b.id==="fishery").workers,0);
    assert.equal(database.select().from(population).get().injured,2);
    assert.equal(saved.city.food,expected.city.food);
    const records=database.select().from(townRecords).where(eq(townRecords.type,"population")).all();
    assert.equal(records.length,1);
    assert(!records[0].description.includes("Clumsy"));
  });
  reset();
  setDm(true);
};
