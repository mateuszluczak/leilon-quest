ALTER TABLE city ADD COLUMN professions_enabled integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE city ADD COLUMN experience_through_date text;
--> statement-breakpoint
ALTER TABLE citizens ADD COLUMN construction_days integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE citizens ADD COLUMN fishing_days integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE citizens ADD COLUMN woodcutting_days integer NOT NULL DEFAULT 0;
