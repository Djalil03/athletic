import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Node 25 has a Web Storage of its own which, without a file, is an object with no methods and
// hides the localStorage of jsdom. Where the flag exists, it is switched off for the test processes.
const ownStorage = process.allowedNodeEnvironmentFlags.has('--experimental-webstorage');

/** Component tests: jsdom, the same @ alias as the app, Russian strings. */
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/app/test-setup.ts'],
    poolOptions: {
      forks: { execArgv: ownStorage ? ['--no-experimental-webstorage'] : [] },
    },
  },
});
