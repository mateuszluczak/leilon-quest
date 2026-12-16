import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "path";

const dbPath = process.env.DATABASE_URL ?? "./leilon.db";
const sqlite = new Database(dbPath);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("busy_timeout = 5000");

function colNames(table: string): Set<string> {
  return new Set(
    (sqlite.prepare(`PRAGMA table_info("${table}")`).all() as { name: string }[]).map((r) => r.name)
  );
}

function addColumn(table: string, col: string, def: string) {
  if (!colNames(table).has(col)) {
    sqlite.exec(`ALTER TABLE "${table}" ADD COLUMN ${col} ${def}`);
    console.log(`  + ${table}.${col}`);
  }
}

// Patch any columns that the migration tracker may have marked applied
// but never actually executed (happens when drizzle-kit CLI runs non-interactively).
console.log("Patching schema…");
addColumn("city", "hidden_buildings",    "TEXT NOT NULL DEFAULT '[]'");
addColumn("city", "concealed_buildings", "TEXT NOT NULL DEFAULT '[]'");
addColumn("city", "conceal_citizen_age", "INTEGER NOT NULL DEFAULT 0");
addColumn("city", "conceal_citizen_race","INTEGER NOT NULL DEFAULT 0");
addColumn("city", "storm_active",        "INTEGER NOT NULL DEFAULT 0");
addColumn("city", "storm_message",       "TEXT NOT NULL DEFAULT ''");
addColumn("citizens", "concealed",         "INTEGER NOT NULL DEFAULT 0");
addColumn("citizens", "away",              "INTEGER NOT NULL DEFAULT 0");
addColumn("buildings", "notable_workers",  "INTEGER NOT NULL DEFAULT 0");

const db = drizzle(sqlite);
console.log(`Running migrations on ${dbPath}…`);
migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle/migrations") });

// Backfill notable_workers for all buildings from current citizen assignments
console.log("Backfilling notable_workers…");
sqlite.exec(`
  UPDATE buildings SET notable_workers = (
    SELECT COUNT(*) FROM citizens
    WHERE citizens.building_id = buildings.id
      AND citizens.role = 'notable'
      AND citizens.status IN ('healthy', 'exhausted')
      AND citizens.draft = 0
      AND citizens.away = 0
  )
`);

console.log("Done.");
sqlite.close();
