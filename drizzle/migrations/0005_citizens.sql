CREATE TABLE `citizens` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`race` text DEFAULT 'human' NOT NULL,
	`gender` text DEFAULT 'male' NOT NULL,
	`age` integer DEFAULT 30 NOT NULL,
	`status` text DEFAULT 'healthy' NOT NULL,
	`role` text DEFAULT 'citizen' NOT NULL,
	`building_id` text,
	`spouse_id` integer,
	`npc_id` integer,
	`notes` text
);
