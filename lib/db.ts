import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

// Module-level singleton so the connection is reused across hot reloads in dev
const globalForDb = globalThis as unknown as { db: ReturnType<typeof drizzle> };

function createDb() {
  // During `next build`, Next.js runs 47 parallel workers that all import this
  // module simultaneously. Opening the same SQLite file from multiple processes
  // at once causes SQLITE_BUSY. Skip DB init at build time — no queries run then.
  if (process.env.NEXT_PHASE === "phase-production-build") {
    return null as unknown as ReturnType<typeof drizzle>;
  }

  const sqlite = new Database(process.env.DATABASE_URL ?? "./leilon.db");
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("busy_timeout = 5000"); // wait up to 5s if locked
  return drizzle(sqlite, { schema });
}

export const db = globalForDb.db ?? createDb();

if (process.env.NODE_ENV !== "production") {
  globalForDb.db = db;
}
