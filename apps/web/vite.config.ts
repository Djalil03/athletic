import { tokens } from '@athletic/tokens';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

/** index.html gets the theme colours from the tokens, not hard-coded copies. */
const tokenColorsInHtml = (): Plugin => ({
  name: 'athletic-token-colors-in-html',
  transformIndexHtml: (html) =>
    html
      .replaceAll('%ATHLETIC_BG_LIGHT%', tokens.color.light.bg)
      .replaceAll('%ATHLETIC_BG_DARK%', tokens.color.dark.bg),
});

export default defineConfig({
  plugins: [react(), tailwindcss(), tokenColorsInHtml()],
  // FSD layers: @/app, @/pages, @/widgets, @/features, @/entities, @/shared (see tsconfig paths).
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    port: 5173,
    // The API runs on :3000; same-origin /api in dev avoids CORS hassle.
    proxy: { '/api': 'http://localhost:3000', '/media': 'http://localhost:3000' },
  },
});
