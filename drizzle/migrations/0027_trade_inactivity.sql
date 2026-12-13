ALTER TABLE citizens ADD COLUMN construction_idle_days integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE citizens ADD COLUMN fishing_idle_days integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE citizens ADD COLUMN woodcutting_idle_days integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE citizens ADD COLUMN guard_idle_days integer NOT NULL DEFAULT 0;
