import { WEATHER } from "./weather";
import type { Race } from "./names";
import type { CitizenTrait } from "./traits";
import { index, integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Single-row table representing the city's global state
export const city = sqliteTable("city", {
  id: integer("id").primaryKey(), // always 1
  currentDate: text("current_date").notNull(), // in-game date e.g. "1492-04-01"
  gold: integer("gold").notNull().default(0),
  materials: integer("materials").notNull().default(0),
  population: integer("population").notNull().default(0),
  food: integer("food").notNull().default(0),
  foodShortage: real("food_shortage").notNull().default(0),
  debtDays: integer("debt_days").notNull().default(0),
  lastPatrol: integer("last_patrol"), // null until the first watch is settled
  palisadeLevel: integer("palisade_level").notNull().default(0), // 0=ruined, 1=fixed palisade, 2=gates, 3=reinforced walls
  totalDeceased: integer("total_deceased").notNull().default(0),
  morale: integer("morale").notNull().default(0), // base morale set by DM, -100 to 100
  playerPassword: text("player_password"), // shared password for player access (nullable = no login required yet)
  plotState: text("plot_state").notNull().default('{"base":1,"levels":{}}'),
  hiddenBuildings: text("hidden_buildings").notNull().default("[]"),    // JSON array of building IDs not shown on map
  concealedBuildings: text("concealed_buildings").notNull().default("[]"), // JSON array of building IDs shown as "???"
  seasonOverride: text("season_override"),
  weather: text("weather", { enum: WEATHER }).notNull().default("clear"),
  stormActive: integer("storm_active").notNull().default(0),             // 1 = storm event active
  stormMessage: text("storm_message").notNull().default(""),             // DM-editable message shown to players
  musicTrack: text("music_track"),                                       // filename served at /api/music/<name>; null = no music
  achievements: text("achievements").notNull().default("{}"),
  rebuildingVisible: integer("rebuilding_visible").notNull().default(0),
  rebuildingGoals: text("rebuilding_goals"),
  showWalkers: integer("show_walkers").notNull().default(1),
  nightMode: integer("night_mode").notNull().default(0),                 // 1 = dark veil over the map
  palisadeMapX: integer("palisade_map_x").notNull().default(2048),       // map-canvas pixel coords for the palisade nameplate
  palisadeMapY: integer("palisade_map_y").notNull().default(300),
  professionsEnabled: integer("professions_enabled").notNull().default(0),
  experienceThroughDate: text("experience_through_date"), // high-water mark prevents XP from replaying dates
  locked: integer("locked").notNull().default(0),                        // 1 = freeze player-facing mutations (allocations, stash, market)
});

export const buildings = sqliteTable("buildings", {
  id: text("id").primaryKey(), // e.g. "fishery", "market"
  name: text("name").notNull(),
  level: text("level").notNull().default("ruined"), // ruined | level_1 | level_2
  goldPerDay: real("gold_per_day").notNull().default(0),
  matsPerDay: real("mats_per_day").notNull().default(0),
  foodPerDay: real("food_per_day").notNull().default(0),
  description: text("description").notNull().default(""),
  mapX: integer("map_x").notNull().default(0), // % from left for map positioning
  mapY: integer("map_y").notNull().default(0), // % from top for map positioning
  spriteSize: integer("sprite_size").notNull().default(60),   // px width on map
  spriteHeight: integer("sprite_height").notNull().default(0), // px height (0 = square, use spriteSize)
  workers: integer("workers").notNull().default(0), // assigned regular (citizen-role) workers
  notableWorkers: integer("notable_workers").notNull().default(0), // assigned notable-role citizens (contribute to production, no wage)
  // Per-worker overrides — null means use the blueprint default
  wagePerWorker: real("wage_per_worker"),
  foodPerWorker: real("food_per_worker"),
  matsPerWorker: real("mats_per_worker"),
  upgradeQuestId: integer("upgrade_quest_id"), // quest that must be completed before next upgrade (nullable)
  upgradeEndDate: text("upgrade_end_date"),    // set while building is under construction
  upgradePrevLevel: text("upgrade_prev_level"), // level before current construction started (for cancel)
  upgradeBuildersCount: integer("upgrade_builders_count"), // how many builders are on this job
});

export const npcs = sqliteTable("npcs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  buildingId: text("building_id")
    .notNull()
    .references(() => buildings.id),
  name: text("name").notNull(),
  role: text("role").notNull(),
  description: text("description").notNull(),
  portrait: text("portrait"), // filename served at /api/portraits/<name> e.g. "gandalf.png"
  deceased: integer("deceased").notNull().default(0), // 0 = alive, 1 = deceased
  deceasedDate: text("deceased_date"), // in-game date of death
});

export const quests = sqliteTable("quests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  descriptionPl: text("description_pl"),
  objective: text("objective"),
  objectivePl: text("objective_pl"),
  reward: text("reward"),
  rewardPl: text("reward_pl"),
  status: text("status").notNull().default("active"), // active | completed | failed
  dateAdded: text("date_added").notNull(), // in-game date
  expiresAfterDays: integer("expires_after_days"), // optional: days from dateAdded until quest expires
  draft: integer("draft").notNull().default(0), // 1 = hidden from players until published
});

export const cityEvents = sqliteTable("city_events", {
  gameDate: text("game_date").primaryKey(),
  token: text("token").notNull(),
  proposal: text("proposal", { mode: "json" }).$type<import("./city-events").Proposal>().notNull(),
  approved: integer("approved").notNull().default(0),
});

export const townRecords = sqliteTable("town_records", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  gameDate: text("game_date").notNull(),
  realTs: text("real_ts").notNull(), // ISO timestamp
  type: text("type").notNull(), // upgrade | resource | morale | time_advance | npc | population | quest | stash
  description: text("description").notNull(),
  descriptionPl: text("description_pl"),
});

// Temple population tracker — single row, always id = 1
export const population = sqliteTable("population", {
  id: integer("id").primaryKey(), // always 1
  healthy: integer("healthy").notNull().default(0),
  injured: integer("injured").notNull().default(0),
});

// Individual named citizens
export const citizens = sqliteTable("citizens", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  race: text("race").notNull().default("human"),    // human | dwarf | half-elf | halfling | tiefling
  gender: text("gender").notNull().default("male"), // male | female
  age: integer("age").notNull().default(30),
  status: text("status").notNull().default("healthy"), // healthy | exhausted | injured | dead
  role: text("role").notNull().default("citizen"),     // citizen | homemaker | notable
  buildingId: text("building_id"),                     // current workplace assignment
  spouseId: integer("spouse_id"),                       // self-reference FK (SQLite doesn't enforce)
  npcId: integer("npc_id"),                            // legacy: links to old npcs table
  notes: text("notes"),
  racialOverride: text("racial_override").$type<Race>(),
  traits: text("traits", { mode: "json" }).$type<CitizenTrait[]>().notNull().default([]),
  practiceCredits: text("practice_credits", { mode: "json" }).$type<Record<string, number>>().notNull().default({}),
  constructionDays: integer("construction_days").notNull().default(0),
  fishingDays: integer("fishing_days").notNull().default(0),
  woodcuttingDays: integer("woodcutting_days").notNull().default(0),
  guardDays: integer("guard_days").notNull().default(0),
  farmingDays: integer("farming_days").notNull().default(0),
  craftingDays: integer("crafting_days").notNull().default(0),
  constructionIdleDays: integer("construction_idle_days").notNull().default(0),
  fishingIdleDays: integer("fishing_idle_days").notNull().default(0),
  woodcuttingIdleDays: integer("woodcutting_idle_days").notNull().default(0),
  guardIdleDays: integer("guard_idle_days").notNull().default(0),
  farmingIdleDays: integer("farming_idle_days").notNull().default(0),
  craftingIdleDays: integer("crafting_idle_days").notNull().default(0),
  // Notable citizen fields (populated when role = "notable")
  portrait: text("portrait"),        // filename served at /api/portraits/<name>
  description: text("description"),  // English, including legacy descriptions
  descriptionPl: text("description_pl"),
  walkingSprite: text("walking_sprite").unique(),
  npcRole: text("npc_role"),         // character title/role (e.g. "Innkeeper")
  deceasedDate: text("deceased_date"), // in-game date of death
  concealed: integer("concealed").notNull().default(0), // 1 = hide all details except role/location
  offDuty: integer("off_duty").notNull().default(0), // Keep the post, miss the next shift.
  away: integer("away").notNull().default(0),           // 1 = absent from city; not counted for work or housing
  draft: integer("draft").notNull().default(0),         // 1 = hidden from players until published
});

export const citizenMemories = sqliteTable("citizen_memories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  citizenId: integer("citizen_id").notNull().references(() => citizens.id, { onDelete: "cascade" }),
  gameDate: text("game_date").notNull(),
  content: text("content").notNull(),
  contentPl: text("content_pl"),
  revision: integer("revision").notNull().default(1),
}, (t) => [index("citizen_memories_by_date").on(t.citizenId, t.gameDate, t.id)]);
export type CitizenMemory = typeof citizenMemories.$inferSelect;

// Parentage is independent of marriage (including adoptive and blended families).
export const citizenParents = sqliteTable("citizen_parents", {
  parentId: integer("parent_id").notNull().references(() => citizens.id, { onDelete: "cascade" }),
  childId: integer("child_id").notNull().references(() => citizens.id, { onDelete: "cascade" }),
}, (table) => [primaryKey({ columns: [table.parentId, table.childId] }), index("citizen_parents_child_idx").on(table.childId)]);
export type CitizenParent = typeof citizenParents.$inferSelect;

// A single canonical row represents a reciprocal, explicitly recorded sibling relationship.
export const citizenSiblings = sqliteTable("citizen_siblings", {
  firstId: integer("first_id").notNull().references(() => citizens.id, { onDelete: "cascade" }),
  secondId: integer("second_id").notNull().references(() => citizens.id, { onDelete: "cascade" }),
}, (table) => [primaryKey({ columns: [table.firstId, table.secondId] }), index("citizen_siblings_second_idx").on(table.secondId)]);
export type CitizenSibling = typeof citizenSiblings.$inferSelect;

export type City = typeof city.$inferSelect;
export type Building = typeof buildings.$inferSelect;
export type Npc = typeof npcs.$inferSelect;
export type Quest = typeof quests.$inferSelect;
export type TownRecord = typeof townRecords.$inferSelect;
export type Population = typeof population.$inferSelect;
export type Citizen = typeof citizens.$inferSelect;
