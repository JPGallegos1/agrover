import { cloudflare } from '@cloudflare/vite-plugin';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    tanstackRouter({
      target: 'react',
      autoCodeSplitting: true,
    }),
    react(),
    cloudflare(),
  ],
  // Coincide con el origen permitido por defecto en DASHBOARD_ORIGIN de la API.
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
});
