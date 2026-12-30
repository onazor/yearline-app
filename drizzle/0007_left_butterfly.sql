CREATE TABLE `profile` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`photo` text,
	`cover` text,
	`cover_y` integer DEFAULT 50 NOT NULL,
	`version` integer DEFAULT 1 NOT NULL
);
