#!/usr/bin/env bash
# CI check (task 059): after `pnpm build`, the API runs from dist in a clean copy with production
# dependencies only (`pnpm install --prod`) — no tsc, no dev packages — on an empty database,
# in NODE_ENV=production, and stops with code 0 on SIGTERM.
#
#   ADMIN_URL  a Postgres role that may create roles and databases (the CI service by default)
#   COPY       where the clean copy goes (a new temp folder by default)
set -euo pipefail

ADMIN_URL=${ADMIN_URL:-postgres://athletic:athletic@localhost:5432/athletic}
COPY=${COPY:-$(mktemp -d)}
PORT=${PORT:-3999}
NAME=athletic_prod_check
# Not «athletic»: production refuses the example password.
PASSWORD="prod-check-$RANDOM$RANDOM"

step() { printf '\n== %s\n' "$*"; }
# On a failure, the API log (once there is one) says why.
trap '[[ -f "$COPY/api.log" ]] && cat "$COPY/api.log"' ERR

step "clean copy in $COPY: the files in git and the build output, no node_modules"
git ls-files -z | tar --null -T - -cf - | tar -xf - -C "$COPY"
cp -r packages/core/dist "$COPY/packages/core/"
cp -r apps/api/dist "$COPY/apps/api/"
cd "$COPY"
pnpm install --prod --frozen-lockfile
test ! -e apps/api/node_modules/typescript || { echo 'dev packages were installed'; exit 1; }

step "an empty database whose owner is not a superuser"
(cd apps/api && ADMIN_URL="$ADMIN_URL" node --input-type=module -e "
import pg from 'pg';
const client = new pg.Client(process.env.ADMIN_URL);
await client.connect();
for (const q of [
  'drop database if exists $NAME',
  'drop role if exists $NAME',
  \"create role $NAME login password '$PASSWORD'\",
  'create database $NAME owner $NAME',
]) await client.query(q);
await client.end();
")

export NODE_ENV=production
export DATABASE_URL="postgres://$NAME:$PASSWORD@localhost:5432/$NAME"
JWT_ACCESS_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
JWT_REFRESH_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
export JWT_ACCESS_SECRET JWT_REFRESH_SECRET PORT
export WEB_ORIGIN=https://athletic.example.com
export OFF_CONTACT=ci@athletic.example.com
export REGISTRATION_CODE=ci-invite

step "migrate from the root, seed from apps/api; a second migrate applies nothing"
pnpm --filter @athletic/api migrate
(cd apps/api && pnpm seed)
node apps/api/dist/shared/db/migrate.js

step "import:off from a one-product file (no download)"
OFF_FILE="$COPY/off-check.jsonl.gz"
node -e "
const line = JSON.stringify({ code: '4870000000012', countries_tags: ['en:kazakhstan'],
  product_name_ru: 'Проверка CI', nutriments: { 'energy-kcal_100g': 100, proteins_100g: 5,
  fat_100g: 3, carbohydrates_100g: 12 } });
require('fs').writeFileSync(process.argv[1], require('zlib').gzipSync(line + '\n'));
" "$OFF_FILE"
(cd apps/api && pnpm import:off "$OFF_FILE")

step "import:exercises loads without dev packages (stops before the download: no DATABASE_URL)"
if out=$(DATABASE_URL='' node apps/api/dist/shared/db/import-exercises.js 2>&1); then exit 1; fi
grep -q 'DATABASE_URL is not set' <<<"$out" || { echo "$out"; exit 1; }

step "seed-history refuses in production"
if node apps/api/dist/scripts/seed-history.js ci@athletic.example.com; then exit 1; fi

step "start:prod; ready answers 200, docs are off"
(cd apps/api && pnpm start:prod) >api.log 2>&1 &
pnpm_pid=$!
for _ in $(seq 60); do
  curl -fsS "http://localhost:$PORT/api/health/ready" >/dev/null 2>&1 && break
  sleep 0.5
done
curl -fsS "http://localhost:$PORT/api/health/ready"
echo
test "$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:$PORT/api/docs")" = 404

step "the owner registers with the code and becomes admin"
curl -fsS -X POST "http://localhost:$PORT/api/auth/register" -H 'content-type: application/json' \
  -d '{"email":"owner@athletic.example.com","password":"password123","displayName":"Owner","inviteCode":"ci-invite"}' \
  >/dev/null
(cd apps/api && pnpm set-role owner@athletic.example.com admin)

step "SIGTERM: the process stops with code 0"
if [[ "${OS:-}" == Windows_NT ]]; then
  # Windows has no SIGTERM to send; the stop itself is covered by shutdown.e2e.test.ts.
  kill "$pnpm_pid"
  echo 'skipped on Windows; production check passed up to here'
  exit 0
fi
api_pid=$(pgrep -f '^node dist/main.js')
kill -TERM "$api_pid"
wait "$pnpm_pid"
cat api.log
grep -q 'Athletic API: env production' api.log
echo 'production check passed'
