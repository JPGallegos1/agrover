import { defineConfig } from 'drizzle-kit';

/**
 * Generate SQL migrations locally (SQLite dialect).
 * Remote push/migrate over D1 HTTP requires CLOUDFLARE_ACCOUNT_ID,
 * CLOUDFLARE_DATABASE_ID and CLOUDFLARE_D1_TOKEN (never commit secrets).
 */
export default defineConfig({
  schema: './src/schema.ts',
  out: './migrations',
  dialect: 'sqlite',
});
