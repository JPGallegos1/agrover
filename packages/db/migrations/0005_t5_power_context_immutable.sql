DROP INDEX IF EXISTS `power_contexts_cache_key_uidx`;--> statement-breakpoint
CREATE INDEX `power_contexts_cache_key_idx` ON `power_contexts` (`cache_key`);
