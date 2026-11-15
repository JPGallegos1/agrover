ALTER TABLE `mission_runs` ADD `confirmed_sequence` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `mission_runs` ADD `total_sequences` integer;--> statement-breakpoint
CREATE UNIQUE INDEX `observations_run_sequence_uidx` ON `observations` (`run_id`,`sequence`);
