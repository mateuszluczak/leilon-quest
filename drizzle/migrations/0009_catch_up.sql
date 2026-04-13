ALTER TABLE `city` ADD `food` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `city` ADD `total_deceased` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `buildings` ADD `food_per_day` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `buildings` ADD `workers` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `npcs` ADD `deceased` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `npcs` ADD `deceased_date` text;
