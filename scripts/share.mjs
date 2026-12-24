// `pnpm share [ngrok|cloudflare]`: the built app on this computer, public through a tunnel, for
// testers. Not a deployment: it lives while this computer and the command run (docs/sharing.md).
//
//   API      apps/api/dist/main.js on :3000, apps/api/.env overridden by apps/api/.env.share
//   web      `vite preview` of apps/web/dist on 127.0.0.1:4173; it proxies /api and /media to :3000
//   tunnel   ngrok in Docker (NGROK_AUTHTOKEN, NGROK_URL in .env.share) or a Cloudflare Quick Tunnel
//
// The first run writes apps/api/.env.share (not in git): fresh JWT secrets — the ones in .env come
// from .env.example and are public, so anyone could forge an admin token — and an invite code.
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const apiDir = `${root}apps/api`;
const webDir = `${root}apps/web`;
const shareEnv = `${apiDir}/.env.share`;
const WEB_PORT = 4173;
const local = `http://127.0.0.1:${WEB_PORT}`;
const NGROK_CONTAINER = 'athletic-ngrok';

// The ngrok account of this project, apart from the global ngrok config.
const NGROK_LINES = [
  '# ngrok of this project: Your Authtoken and the free domain (Domains) from dashboard.ngrok.com;',
  '# empty — the global ngrok config (ngrok config add-authtoken) and a random address',
  'NGROK_AUTHTOKEN=',
  'NGROK_URL=',
  '',
].join('\n');

if (!existsSync(shareEnv)) {
  const hex = () => randomBytes(32).toString('hex');
  writeFileSync(
    shareEnv,
    [
      '# pnpm share (scripts/share.mjs): overrides apps/api/.env while the app is public. Not in git.',
      `JWT_ACCESS_SECRET=${hex()}`,
      `JWT_REFRESH_SECRET=${hex()}`,
      '# Testers enter it in «Код приглашения» when they register; empty — anyone may register',
      `REGISTRATION_CODE=${randomBytes(4).toString('hex')}`,
      '',
      NGROK_LINES,
    ].join('\n'),
  );
  console.log(`[share] wrote ${shareEnv}`);
}
// A file written before the ngrok settings existed gets them appended.
if (!/^NGROK_AUTHTOKEN=/m.test(readFileSync(shareEnv, 'utf8'))) {
  appendFileSync(shareEnv, `\n${NGROK_LINES}`);
}
const share = Object.fromEntries(
  readFileSync(shareEnv, 'utf8')
    .split(/\r?\n/)
    .map((line) => /^([A-Z_]+)=(.*)$/.exec(line.trim()))
    .filter(Boolean)
    .map(([, key, value]) => [key, value.trim()]),
);
const inviteCode = share.REGISTRATION_CODE;
const ngrokUrl = share.NGROK_URL || process.env.NGROK_URL;
const ngrokToken = share.NGROK_AUTHTOKEN || process.env.NGROK_AUTHTOKEN;

const tunnel = process.argv[2] ?? 'ngrok';
const tunnels = {
  // ngrok runs in Docker (the database needs Docker anyway): nothing to install. The token goes in
  // through the environment, not the command line.
  ngrok: {
    command: 'docker',
    args: [
      'run',
      '--rm',
      '--name',
      NGROK_CONTAINER,
      '-e',
      'NGROK_AUTHTOKEN',
      'ngrok/ngrok:latest',
      'http',
      `host.docker.internal:${WEB_PORT}`,
      '--log=stdout',
      '--log-format=logfmt',
      ...(ngrokUrl ? [`--url=${ngrokUrl}`] : []),
    ],
    env: { ...process.env, NGROK_AUTHTOKEN: ngrokToken },
    url: /url=(https:\/\/\S+)/,
    install: 'start Docker Desktop',
  },
  cloudflare: {
    command: 'cloudflared',
    args: ['tunnel', '--no-autoupdate', '--url', local],
    url: /(https:\/\/[a-z0-9-]+\.trycloudflare\.com)/,
    install: 'winget install Cloudflare.cloudflared',
  },
};
const spec = tunnels[tunnel];
if (!spec) fail(`unknown tunnel "${tunnel}": ngrok or cloudflare`);
if (tunnel === 'ngrok' && !ngrokToken) fail(`NGROK_AUTHTOKEN is empty in ${shareEnv}`);

for (const file of [`${apiDir}/dist/main.js`, `${webDir}/dist/index.html`]) {
  if (!existsSync(file)) fail(`${file} is missing: run pnpm build (pnpm share does it for you)`);
}
const vite = `${webDir}/node_modules/vite/bin/vite.js`;
if (!existsSync(vite)) fail('vite is not installed: run pnpm install');

// The tunnel is not opened onto this database while it holds an administrator of the tests or
// lets anyone register (task 060).
await checkDatabase();

const children = [];
let stopping = false;

function start(name, command, args, options = {}) {
  const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'], ...options });
  children.push(child);
  child.on('error', (error) =>
    stop(
      1,
      error.code === 'ENOENT'
        ? `${command} is not installed: ${spec.install}`
        : `${name}: ${error.message}`,
    ),
  );
  child.on('exit', (code) => stop(1, `${name} stopped (code ${code})`));
  return child;
}

function prefixed(name, stream, filter = () => true) {
  let rest = '';
  stream.on('data', (chunk) => {
    const lines = (rest + chunk).split(/\r?\n/);
    rest = lines.pop();
    for (const line of lines) if (line && filter(line)) console.log(`[${name}] ${line}`);
  });
}

function stop(code, message) {
  if (stopping) return;
  stopping = true;
  if (message) console.error(`[share] ${message}`);
  for (const child of children) if (child.exitCode === null) child.kill();
  // Killing `docker run` leaves the container running.
  if (tunnel === 'ngrok') spawnSync('docker', ['rm', '-f', NGROK_CONTAINER], { stdio: 'ignore' });
  setTimeout(() => process.exit(code), 500);
}

function fail(message) {
  console.error(`[share] ${message}`);
  process.exit(1);
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

// Later --env-file wins: .env.share overrides the secrets and the invite code from .env.
const api = start(
  'api',
  process.execPath,
  ['--env-file-if-exists=.env', '--env-file=.env.share', 'dist/main.js'],
  { cwd: apiDir },
);
// Nest lists every route on start; only the config line and the errors are worth showing.
prefixed('api', api.stdout, (line) => line.includes('Athletic API:') || /error/i.test(line));
prefixed('api', api.stderr);

const web = start(
  'web',
  process.execPath,
  [vite, 'preview', '--host', '127.0.0.1', '--port', String(WEB_PORT), '--strictPort'],
  { cwd: webDir },
);
prefixed('web', web.stderr);

if (!(await apiReady())) stop(1, 'the API is not ready in 60 s: is the database up (pnpm db:up)?');
if (stopping) await new Promise(() => {}); // stop() exits shortly

// A container left by a crashed run would hold the name (and the ngrok session).
if (tunnel === 'ngrok') spawnSync('docker', ['rm', '-f', NGROK_CONTAINER], { stdio: 'ignore' });
const tunnelProcess = start(tunnel, spec.command, spec.args, { env: spec.env ?? process.env });
let announced = false;
const watchTunnel = (line) => {
  const url = spec.url.exec(line)?.[1];
  if (url && !announced) {
    announced = true;
    console.log(`\n[share] public address: ${url}`);
    console.log(`[share] invite code:    ${inviteCode || '(none — registration is open)'}`);
    console.log('[share] Ctrl+C stops everything\n');
    void probeClientIp(url);
  }
  return /lvl=(eror|crit)|ERR_|error/i.test(line);
};
prefixed(tunnel, tunnelProcess.stdout, watchTunnel);
prefixed(tunnel, tunnelProcess.stderr, watchTunnel);

/** The settings the API starts with: the environment, then .env.share over .env. */
function apiEnv() {
  const read = (file) =>
    existsSync(file)
      ? Object.fromEntries(
          readFileSync(file, 'utf8')
            .split(/\r?\n/)
            .map((line) => /^([A-Z_]+)=(.*)$/.exec(line.trim()))
            .filter(Boolean)
            .map(([, key, value]) => [key, value.trim()]),
        )
      : {};
  return { ...read(`${apiDir}/.env`), ...read(shareEnv), ...process.env };
}

async function withDatabase(use) {
  const { DATABASE_URL: url } = apiEnv();
  if (!url) fail('DATABASE_URL is not set (apps/api/.env)');
  const pg = createRequire(`${apiDir}/package.json`)('pg');
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5000 });
  try {
    await client.connect();
  } catch (error) {
    fail(`the database is not reachable (${error.message}): pnpm db:up`);
  }
  try {
    return await use(client);
  } finally {
    await client.end();
  }
}

async function checkDatabase() {
  const problems = [];
  if (!inviteCode)
    problems.push(
      `REGISTRATION_CODE is empty in ${shareEnv}: anyone could register. Set a value there (any string).`,
    );
  const admins = await withDatabase(async (client) => {
    const { rows } = await client.query(
      "select email from users where role = 'admin' and email ilike '%@example.com' order by email",
    );
    return rows.map((r) => r.email);
  });
  if (admins.length > 0)
    problems.push(
      `${String(admins.length)} administrator(s) of the tests (${admins.slice(0, 3).join(', ')}${admins.length > 3 ? ', …' : ''}) ` +
        'have a password from the test code. What would be deleted: pnpm --filter @athletic/api db:clean-tests ' +
        '(after a backup and a look at the list: … db:clean-tests --yes)',
    );
  // «200 г риса» is the cooked rice only once the migrations and the seed (dry ↔ cooked pairs,
  // aliases) are applied to this database (task 065).
  const paired = await withDatabase((client) =>
    client
      .query('select count(*)::int as n from foods where form is not null')
      .then((r) => r.rows[0].n)
      .catch(() => -1),
  );
  if (paired <= 0)
    problems.push(
      'the base of foods is not updated for «Словами» (dry ↔ cooked): «200 г риса» would be counted as dry rice. ' +
        'Run pnpm db:migrate, then pnpm db:seed',
    );
  if (problems.length > 0) fail(`the tunnel is not opened:\n  - ${problems.join('\n  - ')}`);
}

/**
 * One wrong sign-in through the public address, to see which IP the API counts it for. When it is
 * this machine or its network, not the visitor, X-Forwarded-For does not get through, and the
 * limit on attempts (task 060) would be one limit for all the testers.
 */
async function probeClientIp(publicUrl) {
  const probe = 'share-check@athletic.example.com';
  try {
    await fetch(`${publicUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'ngrok-skip-browser-warning': '1' },
      body: JSON.stringify({ email: probe, password: 'share-check' }),
    });
    const ip = await withDatabase(async (client) => {
      const { rows } = await client.query(
        'delete from auth_attempts where email = $1 returning ip',
        [probe],
      );
      return rows[0]?.ip;
    });
    if (!ip) {
      console.warn('[share] the check of the visitors’ addresses got no answer');
      return;
    }
    const own = /^(::1$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|fe80:|f[cd])/i;
    if (own.test(ip.replace(/^::ffff:/, '')))
      console.warn(
        `[share] WARNING: the API sees visitors as ${ip}, an address of this computer or its network: ` +
          'X-Forwarded-For does not get through the tunnel. All testers would share one limit on sign-in attempts.',
      );
    else console.log(`[share] visitors are told apart: the API saw this check as ${ip}`);
  } catch (error) {
    console.warn(`[share] the check of the visitors’ addresses failed: ${error.message}`);
  }
}

async function apiReady() {
  // The first start after a build can be slow on Windows (antivirus scans the new dist files).
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch('http://127.0.0.1:3000/api/health/ready')).ok) return true;
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}
