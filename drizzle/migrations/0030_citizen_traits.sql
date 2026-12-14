ALTER TABLE citizens ADD COLUMN traits TEXT NOT NULL DEFAULT '[]';
--> statement-breakpoint
ALTER TABLE citizens ADD COLUMN practice_credits TEXT NOT NULL DEFAULT '{}';

--> statement-breakpoint
ALTER TABLE citizens ADD COLUMN racial_override TEXT;
