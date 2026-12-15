ALTER TABLE city ADD COLUMN food_shortage REAL NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE city ADD COLUMN debt_days INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE city ADD COLUMN last_patrol INTEGER;
--> statement-breakpoint
UPDATE city SET debt_days = 1 WHERE gold < 0;
--> statement-breakpoint
-- Preserve custom income set by the DM.
UPDATE buildings SET gold_per_day = CASE level
  WHEN 'level_1' THEN 3 WHEN 'level_2' THEN 6 WHEN 'level_3' THEN 10
  ELSE gold_per_day END
WHERE id = 'pinchwit_farm' AND gold_per_day = 0;
