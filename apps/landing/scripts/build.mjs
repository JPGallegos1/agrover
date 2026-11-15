import { cp, mkdir, rm } from 'node:fs/promises';
import { build } from 'esbuild';

// Only generated assets are replaced; public/ remains the static source of truth.
await rm('dist/assets', { recursive: true, force: true });
await mkdir('dist/assets', { recursive: true });
await cp('public', 'dist/assets', { recursive: true });
await build({
  entryPoints: ['src/main.ts'],
  outfile: 'dist/assets/locale.js',
  bundle: true,
  minify: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
});
