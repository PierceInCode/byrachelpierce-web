CREATE TABLE `contact_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`message` text NOT NULL,
	`subject` text,
	`size_wanted` text,
	`needed_by` text,
	`budget` text,
	`page` text NOT NULL,
	`sender_hash` text NOT NULL,
	`status` text NOT NULL,
	`error` text
);
--> statement-breakpoint
CREATE INDEX `contact_messages_sender_hash_created_at_idx` ON `contact_messages` (`sender_hash`,`created_at`);