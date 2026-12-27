ALTER TABLE citizens ADD COLUMN off_duty INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE city_events (
  game_date TEXT PRIMARY KEY NOT NULL,
  token TEXT NOT NULL,
  proposal TEXT NOT NULL,
  approved INTEGER NOT NULL DEFAULT 0
);
