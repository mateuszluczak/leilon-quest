/**
 * One-off remediation for buildings whose upgrade was started under the OLD
 * code path (which bumped `level` immediately) and is still in progress.
 *
 * The new code keeps `level` at the prior level until completion, then bumps
 * via NEXT_LEVEL[currentLevel]. A legacy in-progress upgrade therefore looks
 * like:
 *     level === NEXT_LEVEL[upgradePrevLevel]
 *
 * If the upgradeEndDate is allowed to pass in that state, the new completion
 * code would advance the building one *additional* level — a free upgrade
 * players didn't pay for.
 *
 * This script reverts each such row to `upgradePrevLevel` and restores the
 * production stats from the blueprint. The upgrade markers are kept, so the
 * new system will complete the upgrade correctly on the scheduled date.
 *
 * Idempotent: running it twice is a no-op the second time.
 *
 * Run on prod with:
 *     railway run npx tsx scripts/fix-legacy-upgrades.ts
 */
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { eq, isNotNull } from "drizzle-orm";
import { buildings } from "../lib/schema";
import { BUILDING_BLUEPRINTS, NEXT_LEVEL, type Level } from "../lib/game-data";

const dbPath = process.env.DATABASE_URL ?? "./leilon.db";
const sqlite = new Database(dbPath);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("busy_timeout = 5000");
const db = drizzle(sqlite);

console.log(`Scanning buildings on ${dbPath}…`);

const inProgress = db
  .select()
  .from(buildings)
  .where(isNotNull(buildings.upgradeEndDate))
  .all();

if (inProgress.length === 0) {
  console.log("No in-progress upgrades. Nothing to do.");
  sqlite.close();
  process.exit(0);
}

let fixed = 0;
let alreadyOk = 0;

for (const b of inProgress) {
  const prev = b.upgradePrevLevel as Level | null;
  const current = b.level as Level;

  if (!prev) {
    console.log(`  ⚠  ${b.id}: in-progress but missing upgradePrevLevel — skipping.`);
    continue;
  }

  const expectedNew = NEXT_LEVEL[prev];
  if (current === prev) {
    // Already in new-style state — completion code will handle it correctly.
    alreadyOk += 1;
    continue;
  }
  if (current !== expectedNew) {
    console.log(
      `  ⚠  ${b.id}: unexpected state (level=${current}, prev=${prev}) — skipping.`,
    );
    continue;
  }

  const stats = BUILDING_BLUEPRINTS[b.id]?.[prev];
  if (!stats) {
    console.log(`  ⚠  ${b.id}: no blueprint for prev level ${prev} — skipping.`);
    continue;
  }

  db.update(buildings)
    .set({
      level: prev,
      goldPerDay: stats.goldPerDay,
      matsPerDay: stats.matsPerDay,
      foodPerDay: stats.foodPerDay,
    })
    .where(eq(buildings.id, b.id))
    .run();

  console.log(
    `  ✓ ${b.id}: ${current} → ${prev} (production reverted; will complete on ${b.upgradeEndDate}).`,
  );
  fixed += 1;
}

console.log(`\nDone. Fixed ${fixed}, already-ok ${alreadyOk}, total in-progress ${inProgress.length}.`);
sqlite.close();
