import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { and, eq, ne, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "../lib/schema";
import {
  rollRace, rollGender, rollAge, rollRole,
  pickFirstName, pickLastName,
  inferNpcGender, inferNpcRace,
} from "../lib/names";

const sqlite = new Database(process.env.DATABASE_URL ?? "./leilon.db");
sqlite.pragma("journal_mode = WAL");
const db = drizzle(sqlite, { schema });

// Run migrations first
migrate(db, { migrationsFolder: "./drizzle/migrations" });

// Seed city (single row) — Eleasis 3, 1492 DR
db.insert(schema.city)
  .values({
    id: 1,
    currentDate: "1492-08-04",
    gold: 100,
    materials: 50,
    population: 200,
    palisadeLevel: 0,
    food: 0,
    totalDeceased: 0,
  })
  .onConflictDoNothing()
  .run();

// Seed population tracker
db.insert(schema.population)
  .values({ id: 1, healthy: 200, injured: 0 })
  .onConflictDoNothing()
  .run();

// Seed buildings
const buildingData = [
  {
    id: "fishery", name: "Fishery", level: "ruined",
    goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, spriteSize: 60, workers: 0,
    description: "Once a thriving fishery on the harbour, now serving as the City Council headquarters. Home to Leilon's governance and public records.",
    mapX: 819, mapY: 1964,
  },
  {
    id: "market", name: "Market", level: "ruined",
    goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, spriteSize: 60, workers: 0,
    description: "The town market square. When active, merchants bring goods and coin flows through Leilon.",
    mapX: 2048, mapY: 1403,
  },
  {
    id: "tavern", name: "Tavern", level: "ruined",
    goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, spriteSize: 60, workers: 0,
    description: "A place of warmth and rumour. Travellers and locals alike gather here to drink and share news.",
    mapX: 2867, mapY: 1684,
  },
  {
    id: "temple", name: "Temple", level: "ruined",
    goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, spriteSize: 60, workers: 0,
    description: "A temple to the gods. When tended, it serves as an infirmary for the town's wounded citizens.",
    mapX: 1229, mapY: 982,
  },
  {
    id: "tower_of_talivar", name: "Tower of Talivar", level: "ruined",
    goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, spriteSize: 311, spriteHeight: 657, workers: 0,
    description: "A crumbling arcane tower. Said to have belonged to the wizard Talivar. Strange energies still linger within.",
    mapX: 2370, mapY: 490,
  },
  {
    id: "smithy", name: "Smithy", level: "ruined",
    goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, spriteSize: 60, workers: 0,
    description: "The town smithy. When operational, it supplies tools and weapons, keeping Leilon's infrastructure sound.",
    mapX: 2253, mapY: 2105,
  },
  {
    id: "barracks", name: "Barracks", level: "ruined",
    goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, spriteSize: 60, workers: 0,
    description: "Military quarters for Leilon's defenders. A restored barracks dramatically increases the safety of the town.",
    mapX: 1024, mapY: 1543,
  },
  {
    id: "graveyard", name: "Graveyard", level: "level_1",
    goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, spriteSize: 60, workers: 0,
    description: "A solemn resting place for Leilon's fallen citizens and notable figures. The names of the dead are recorded here for those who wish to remember.",
    mapX: 3359, mapY: 786,
  },
  {
    id: "pinchwit_farm", name: "Pinchwit Farm", level: "level_1",
    goldPerDay: 0, matsPerDay: 0, foodPerDay: -2, spriteSize: 333, spriteHeight: 196, workers: 0,
    description: "Home to Pinchwit Wigglehoof and her prized herd of goats. The animals require daily feeding but are occasionally sold at market for a tidy profit.",
    mapX: 489, mapY: 664,
  },
  {
    id: "lumberyard", name: "Lumberyard", level: "level_1",
    goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, spriteSize: 60, workers: 0,
    description: "A camp where woodcutters fell and split timber at the forest edge. Assigns workers to produce raw materials for construction and repairs.",
    mapX: 410, mapY: 2301,
  },
  {
    id: "builders_guild", name: "Builders' Guild", level: "level_1",
    goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, spriteSize: 60, workers: 0,
    description: "Leilon's guild of carpenters, masons, and craftsmen. The more builders employed here, the cheaper it becomes to restore and upgrade the town's other buildings.",
    mapX: 1843, mapY: 842,
  },
  {
    id: "settlers_camp", name: "Settlers' Camp", level: "level_1",
    goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, spriteSize: 60, workers: 0,
    description: "A sprawl of tents and makeshift shelters housing those who have not yet found permanent lodging. Can house up to 20 citizens at Level I, and 100 at Level II.",
    mapX: 800, mapY: 800,
  },
  {
    id: "residential", name: "Residential Buildings", level: "level_1",
    goldPerDay: 0, matsPerDay: 0, foodPerDay: 0, spriteSize: 60, workers: 0,
    description: "Rows of homes and lodgings for Leilon's citizens. Each level of restoration houses more of the population in proper comfort — reducing reliance on the Settlers' Camp.",
    mapX: 1400, mapY: 1100,
  },
];

db.insert(schema.buildings).values(buildingData).onConflictDoNothing().run();

// Upgrade lumberyard to level_1 if still ruined (one-time migration)
db.update(schema.buildings)
  .set({ level: "level_1" })
  .where(and(eq(schema.buildings.id, "lumberyard"), eq(schema.buildings.level, "ruined")))
  .run();

// Barracks ruined can no longer have workers — clear if assigned
db.update(schema.buildings)
  .set({ workers: 0 })
  .where(and(eq(schema.buildings.id, "barracks"), eq(schema.buildings.level, "ruined")))
  .run();

// Move Grizzelda Copperwraught from fishery to builders_guild
db.update(schema.npcs)
  .set({ buildingId: "builders_guild" })
  .where(eq(schema.npcs.name, "Grizzelda Copperwraught"))
  .run();

// ── Add Sylla Scalesweep (Notable, Fishery) ─────────────────────────────────
const syllaNpc = db.select().from(schema.npcs).where(eq(schema.npcs.name, "Sylla Scalesweep")).get();
if (!syllaNpc) {
  const npcResult = db.insert(schema.npcs)
    .values({
      name: "Sylla Scalesweep",
      buildingId: "fishery",
      role: "Fishery Scaler",
      description: "A nimble gnome woman with quick hands and a sharper wit. Sylla has scaled more fish than anyone in Leilon and takes quiet pride in it.",
      portrait: null,
      deceased: 0,
      deceasedDate: null,
    })
    .run();
  const npcId = Number(npcResult.lastInsertRowid);
  db.insert(schema.citizens)
    .values({
      firstName: "Sylla",
      lastName: "Scalesweep",
      race: "gnome",
      gender: "female",
      age: 31,
      status: "healthy",
      role: "notable",
      buildingId: "fishery",
      npcId,
    })
    .run();
}

// ── Remove one non-notable fishery worker (Xander Nightsong leaves town) ────
const xander = db.select().from(schema.citizens)
  .where(and(eq(schema.citizens.firstName, "Xander"), eq(schema.citizens.lastName, "Nightsong")))
  .get();
if (xander && xander.status !== "dead") {
  // Clear spouse link if any
  if (xander.spouseId) {
    db.update(schema.citizens).set({ spouseId: null }).where(eq(schema.citizens.id, xander.spouseId)).run();
  }
  db.delete(schema.citizens).where(eq(schema.citizens.id, xander.id)).run();
  // Update city population count
  const cityRow = db.select().from(schema.city).where(eq(schema.city.id, 1)).get();
  if (cityRow) {
    db.update(schema.city).set({ population: cityRow.population - 1 }).where(eq(schema.city.id, 1)).run();
  }
}

// Helper: find-or-create a quest by title; returns its id
function ensureQuest(title: string, description: string, dateAdded: string): number {
  const existing = db.select().from(schema.quests).where(eq(schema.quests.title, title)).get();
  if (existing) return existing.id;
  const result = db.insert(schema.quests).values({ title, description, status: "active", dateAdded }).run();
  return Number(result.lastInsertRowid);
}

// Seed blocking quests and link to buildings
const smithyQuestId = ensureQuest(
  "Torver's Anvil",
  "Torver Emberforge cannot reopen the smithy without a proper anvil. Acquire one and bring it to him before the forge can be restored.",
  "1492-04-01",
);
const templeQuestId = ensureQuest(
  "Holy Water for the Temple",
  "Merrygold Brightshine needs a vial of holy water to consecrate the temple altar and drive out the lingering dark presence within.",
  "1492-04-01",
);
const tavernQuestId = ensureQuest(
  "Beer for the Tavern",
  "The tavern barrels are bone dry. Bring barrels of good ale from a nearby settlement before the innkeeper can welcome any patrons.",
  "1492-04-01",
);

db.update(schema.buildings).set({ upgradeQuestId: smithyQuestId }).where(eq(schema.buildings.id, "smithy")).run();
db.update(schema.buildings).set({ upgradeQuestId: templeQuestId }).where(eq(schema.buildings.id, "temple")).run();
db.update(schema.buildings).set({ upgradeQuestId: tavernQuestId }).where(eq(schema.buildings.id, "tavern")).run();

// ── Seed citizens (only if table is empty) ──────────────────────

const citizenCount = db
  .select({ n: sql<number>`count(*)` })
  .from(schema.citizens)
  .get()?.n ?? 0;

if (citizenCount === 0) {
  // 1. Create notable citizens from existing NPCs
  const allNpcs = db
    .select()
    .from(schema.npcs)
    .where(eq(schema.npcs.deceased, 0))
    .all();

  for (const npc of allNpcs) {
    const parts = npc.name.trim().split(" ");
    const firstName = parts[0];
    const lastName = parts.slice(1).join(" ") || "Unknown";
    const gender = inferNpcGender(firstName);
    const race = inferNpcRace(npc.name);
    db.insert(schema.citizens)
      .values({
        firstName,
        lastName,
        race,
        gender,
        age: 38,
        status: "healthy",
        role: "notable",
        buildingId: npc.buildingId,
        npcId: npc.id,
      })
      .run();
  }

  // 2. Generate regular citizens to fill population
  const cityPop = db.select().from(schema.city).where(eq(schema.city.id, 1)).get()?.population ?? 200;
  const toGenerate = Math.max(0, cityPop - allNpcs.length);

  for (let i = 0; i < toGenerate; i++) {
    const race = rollRace();
    const gender = rollGender();
    const age = rollAge();
    const role = rollRole(age, gender);
    db.insert(schema.citizens)
      .values({
        firstName: pickFirstName(race, gender),
        lastName: pickLastName(race),
        race,
        gender,
        age,
        status: "healthy",
        role,
      })
      .run();
  }

  // 3. Pair spouses: match homemakers with unmarried adult males
  const homemakers = db
    .select()
    .from(schema.citizens)
    .where(and(eq(schema.citizens.role, "homemaker"), ne(schema.citizens.status, "dead")))
    .all();

  const adultMaleCitizens = db
    .select()
    .from(schema.citizens)
    .where(and(eq(schema.citizens.gender, "male"), eq(schema.citizens.role, "citizen")))
    .all()
    .filter((c) => c.age >= 18 && c.age < 60);

  // Shuffle and pair
  const shuffled = [...adultMaleCitizens].sort(() => Math.random() - 0.5);
  const pairCount = Math.min(homemakers.length, shuffled.length);
  for (let i = 0; i < pairCount; i++) {
    const male = shuffled[i];
    const female = homemakers[i];
    db.update(schema.citizens).set({ spouseId: female.id }).where(eq(schema.citizens.id, male.id)).run();
    db.update(schema.citizens).set({ spouseId: male.id }).where(eq(schema.citizens.id, female.id)).run();
  }
}

// ── Seed graveyard with deceased citizens (top up to 5, never remove) ──────
const graveyardDeceased = db
  .select({ n: sql<number>`count(*)` })
  .from(schema.citizens)
  .where(and(eq(schema.citizens.buildingId, "graveyard"), eq(schema.citizens.status, "dead")))
  .get()?.n ?? 0;

for (let i = graveyardDeceased; i < 5; i++) {
  const race = rollRace();
  const gender = rollGender();
  const age = rollAge();
  db.insert(schema.citizens)
    .values({
      firstName: pickFirstName(race, gender),
      lastName: pickLastName(race),
      race,
      gender,
      age,
      status: "dead",
      role: "citizen",
      buildingId: "graveyard",
    })
    .run();
}

// ── Sync buildings.workers with actual citizen assignments ──────────────────
// Recount healthy citizen-workers per building so the buildings table
// stays consistent with the citizens table (seed bypasses syncWorkers).
const allBuildingIds = db.select({ id: schema.buildings.id }).from(schema.buildings).all().map((b) => b.id);
for (const id of allBuildingIds) {
  const count = db
    .select({ n: sql<number>`count(*)` })
    .from(schema.citizens)
    .where(
      and(
        eq(schema.citizens.buildingId, id),
        eq(schema.citizens.status, "healthy"),
        eq(schema.citizens.role, "citizen"),
      )
    )
    .get()?.n ?? 0;
  db.update(schema.buildings).set({ workers: count }).where(eq(schema.buildings.id, id)).run();
}

console.log("✓ Database migrated and seeded.");
sqlite.close();
