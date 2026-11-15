CREATE TABLE `event_analyses` (
	`id` text PRIMARY KEY NOT NULL,
	`run_id` text NOT NULL,
	`notice_id` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`content` text DEFAULT '' NOT NULL,
	`provenance` text,
	`model` text,
	`usage_json` text,
	`error_json` text,
	`power_context_id` text,
	`observation_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`run_id`) REFERENCES `mission_runs`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`notice_id`) REFERENCES `findings`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `event_analyses_notice_uidx` ON `event_analyses` (`notice_id`);
--> statement-breakpoint
CREATE INDEX `event_analyses_run_created_idx` ON `event_analyses` (`run_id`,`created_at`);
