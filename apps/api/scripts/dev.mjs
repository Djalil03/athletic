// Cross-platform dev loop: tsc --watch + restart node on every successful build.
// tsc runs as a plain node child (no shell, no npx): on Windows a shell wrapper would
// survive kill() and leave tsc --watch running after the dev loop stops.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';

const tscBin = createRequire(import.meta.url).resolve('typescript/bin/tsc');
let server;
let restarting = Promise.resolve();

async function restartServer() {
  if (server && server.exitCode === null) {
    const old = server;
    old.kill();
    await once(old, 'exit'); // free the port before the new instance binds it
  }
  server = spawn(process.execPath, ['--enable-source-maps', 'dist/main.js'], { stdio: 'inherit' });
}

const tsc = spawn(
  process.execPath,
  [tscBin, '-p', 'tsconfig.build.json', '--watch', '--preserveWatchOutput'],
  { stdio: ['ignore', 'pipe', 'inherit'] },
);
tsc.stdout.on('data', (chunk) => {
  const text = chunk.toString();
  process.stdout.write(text);
  if (/Found 0 errors/.test(text)) restarting = restarting.then(restartServer);
});

function stop() {
  server?.kill();
  tsc.kill();
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
