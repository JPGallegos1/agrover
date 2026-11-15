ALTER TABLE `mission_runs` ADD `link_status` text DEFAULT 'connected' NOT NULL;--> statement-breakpoint
ALTER TABLE `mission_runs` ADD `last_received_at` integer;--> statement-breakpoint
ALTER TABLE `mission_runs` ADD `source_sequence` integer DEFAULT 0 NOT NULL;
