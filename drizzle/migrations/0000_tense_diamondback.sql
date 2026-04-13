CREATE TABLE `buildings` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`level` text DEFAULT 'ruined' NOT NULL,
	`gold_per_day` integer DEFAULT 0 NOT NULL,
	`mats_per_day` integer DEFAULT 0 NOT NULL,
	`safety` integer DEFAULT 0 NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`map_x` integer DEFAULT 0 NOT NULL,
	`map_y` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `city` (
	`id` integer PRIMARY KEY NOT NULL,
	`current_date` text NOT NULL,
	`gold` integer DEFAULT 0 NOT NULL,
	`materials` integer DEFAULT 0 NOT NULL,
	`population` integer DEFAULT 0 NOT NULL,
	`palisade_level` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `npcs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`building_id` text NOT NULL,
	`name` text NOT NULL,
	`role` text NOT NULL,
	`description` text NOT NULL,
	FOREIGN KEY (`building_id`) REFERENCES `buildings`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `population` (
	`id` integer PRIMARY KEY NOT NULL,
	`healthy` integer DEFAULT 0 NOT NULL,
	`injured` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `quests` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`date_added` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `town_records` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`game_date` text NOT NULL,
	`real_ts` text NOT NULL,
	`type` text NOT NULL,
	`description` text NOT NULL
);
