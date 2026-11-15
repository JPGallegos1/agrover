ALTER TABLE `mission_runs` ADD `scenario_json` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `mission_runs` ADD `rovers_json` text DEFAULT '[]' NOT NULL;
