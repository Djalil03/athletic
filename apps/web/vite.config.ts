import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // The API runs on :3000; same-origin /api in dev avoids CORS hassle.
    proxy: { '/api': 'http://localhost:3000' },
  },
});
