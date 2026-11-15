CREATE TABLE `power_contexts` (
	`id` text PRIMARY KEY NOT NULL,
	`cache_key` text NOT NULL,
	`status` text NOT NULL,
	`provider` text NOT NULL,
	`queried_at` integer NOT NULL,
	`request_json` text NOT NULL,
	`payload_json` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `power_contexts_cache_key_uidx` ON `power_contexts` (`cache_key`);--> statement-breakpoint
CREATE TABLE `mission_run_power_contexts` (
	`run_id` text PRIMARY KEY NOT NULL,
	`power_context_id` text NOT NULL,
	`attached_at` integer NOT NULL,
	FOREIGN KEY (`run_id`) REFERENCES `mission_runs`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`power_context_id`) REFERENCES `power_contexts`(`id`) ON UPDATE no action ON DELETE no action
);
