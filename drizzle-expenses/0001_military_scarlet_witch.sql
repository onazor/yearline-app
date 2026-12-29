ALTER TABLE `categories` ADD `icon` text DEFAULT 'Label' NOT NULL;--> statement-breakpoint
UPDATE `categories` SET `icon` = `name` WHERE `name` IN ('Food', 'Personal', 'Home', 'Technology', 'Transportation', 'Family Support', 'Health', 'Grocery', 'Entertainment', 'Hygiene', 'Dating', 'Shopping', 'Gift', 'Fitness', 'Work', 'Birthday', 'Learning', 'Organization', 'Debt', 'Book');--> statement-breakpoint
UPDATE `categories` SET `icon` = 'Book' WHERE `name` = 'Academic';
