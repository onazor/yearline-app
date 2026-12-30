CREATE TABLE `food_entries` (
	`id` integer PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`meal` text NOT NULL,
	`dish` text NOT NULL,
	`rice` real DEFAULT 0 NOT NULL,
	`items` text NOT NULL,
	`note` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `food_entries_date` ON `food_entries` (`date`);--> statement-breakpoint
CREATE TABLE `food_plan` (
	`id` integer PRIMARY KEY NOT NULL,
	`weekday` integer NOT NULL,
	`meal` text NOT NULL,
	`dish` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `food_plan_weekday_meal` ON `food_plan` (`weekday`,`meal`);--> statement-breakpoint
CREATE TABLE `food_targets` (
	`id` integer PRIMARY KEY NOT NULL,
	`habit` text NOT NULL,
	`start_date` text NOT NULL,
	`amount` integer,
	`is_step` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `food_targets_habit_start` ON `food_targets` (`habit`,`start_date`);