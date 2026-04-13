/**
 * One-time script: set the city's in-game date to Eleasis 5, 1491 DR (1491-08-06).
 * Run with: npx tsx scripts/set-date.ts
 */
import Database from "better-sqlite3";
import { resolve } from "path";

const DB_PATH = resolve(process.env.DATABASE_URL ?? "./leilon.db");
const TARGET  = "1491-08-06";

const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");

const before = (db.prepare("SELECT current_date FROM city WHERE id = 1").get() as { current_date: string }).current_date;
console.log("current date:", before);

db.prepare("UPDATE city SET current_date = ? WHERE id = 1").run(TARGET);

const after = (db.prepare("SELECT current_date FROM city WHERE id = 1").get() as { current_date: string }).current_date;
console.log("new date:    ", after);

db.close();
console.log(after === TARGET ? "✓ Done — Eleasis 5, 1491 DR" : "✗ Update did not persist.");
