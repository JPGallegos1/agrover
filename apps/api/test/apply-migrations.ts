import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';

// Aplica migraciones D1 una vez por archivo de prueba (idempotente).
await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
