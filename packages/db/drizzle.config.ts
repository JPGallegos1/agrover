import { defineConfig } from 'drizzle-kit';

/**
 * Generación local de migraciones SQL (dialect SQLite).
 * Para push/migrate remoto vía D1 HTTP hacen falta CLOUDFLARE_ACCOUNT_ID,
 * CLOUDFLARE_DATABASE_ID y CLOUDFLARE_D1_TOKEN (nunca commitear secretos).
 */
export default defineConfig({
  schema: './src/schema.ts',
  out: './migrations',
  dialect: 'sqlite',
});
