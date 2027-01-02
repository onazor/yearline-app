CREATE TABLE `income` (
	`id` integer PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`name` text NOT NULL,
	`amount` real NOT NULL,
	`category_id` integer NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `income_categories`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `income_date` ON `income` (`date`);--> statement-breakpoint
CREATE INDEX `income_category` ON `income` (`category_id`);--> statement-breakpoint
CREATE TABLE `income_categories` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`color` text NOT NULL,
	`icon` text DEFAULT 'Label' NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `income_categories_name_unique` ON `income_categories` (`name`);--> statement-breakpoint
INSERT INTO `income_categories` (`name`, `color`, `icon`, `sort_order`) VALUES ('Full-time', 'blue', 'Work', 0), ('Part-time', 'green', 'Technology', 1), ('Scholarship', 'orange', 'Learning', 2);
