ALTER TABLE citizens ADD COLUMN farming_days INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE citizens ADD COLUMN crafting_days INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE citizens ADD COLUMN farming_idle_days INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE citizens ADD COLUMN crafting_idle_days INTEGER NOT NULL DEFAULT 0;
