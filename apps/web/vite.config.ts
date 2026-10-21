import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // FSD layers: @/app, @/pages, @/widgets, @/features, @/entities, @/shared (see tsconfig paths).
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    port: 5173,
    // The API runs on :3000; same-origin /api in dev avoids CORS hassle.
    proxy: { '/api': 'http://localhost:3000' },
  },
});
