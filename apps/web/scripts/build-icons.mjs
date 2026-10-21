// pnpm --filter @athletic/web icons — favicons, the Apple touch icon, PWA icons and the web
// manifest, all from public/brand/athletic-app-icon.svg; colours from @athletic/tokens.
// Outputs are committed (public/), so a build needs no native renderer.
import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tokens } from '@athletic/tokens';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const svg = readFileSync(`${PUBLIC}brand/athletic-app-icon.svg`);

const sizes = {
  'favicon-16.png': 16,
  'favicon-32.png': 32,
  'apple-touch-icon.png': 180,
  'icon-192.png': 192,
  'icon-512.png': 512,
};
for (const [file, size] of Object.entries(sizes)) {
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();
  writeFileSync(`${PUBLIC}brand/${file}`, png);
}

const manifest = {
  name: 'Athletic',
  short_name: 'Athletic',
  description: 'Сила по циклам: волна, блок, разгрузка.',
  start_url: '/',
  display: 'standalone',
  lang: 'ru',
  background_color: tokens.color.dark.bg,
  theme_color: tokens.color.dark.bg,
  icons: [
    { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};
writeFileSync(`${PUBLIC}manifest.webmanifest`, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`icons: ${Object.keys(sizes).join(', ')}, manifest.webmanifest`);
