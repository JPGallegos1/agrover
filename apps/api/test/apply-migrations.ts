import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';

// Apply D1 migrations once per test file (idempotent).
await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
