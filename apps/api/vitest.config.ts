import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-pool-workers';
import { defineConfig } from 'vitest/config';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const migrationsPath = path.join(rootDir, '../../packages/db/migrations');
const migrations = await readD1Migrations(migrationsPath);

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        bindings: {
          TEST_MIGRATIONS: migrations,
          // Clave ficticia para pruebas repetibles; el fetch de OpenAI está sustituido.
          OPENAI_API_KEY: 'sk-test-controlled',
        },
      },
    }),
  ],
  test: {
    setupFiles: [
      './test/apply-migrations.ts',
      './test/power-fetch-setup.ts',
      './test/openai-fetch-setup.ts',
    ],
  },
});
