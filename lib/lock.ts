import { eq } from "drizzle-orm";
import { db } from "./db";
import { city } from "./schema";

/**
 * Returns whether the city is currently locked. While locked, player-facing
 * mutations (worker allocations, stash deposits, market trades) are refused
 * with HTTP 423. DM admin actions still go through.
 */
export function isCityLocked(): boolean {
  const row = db.select({ locked: city.locked }).from(city).where(eq(city.id, 1)).get();
  return row?.locked === 1;
}

export const CITY_LOCKED_MESSAGE = "The city is locked. Wait for the DM to unlock before making changes.";
