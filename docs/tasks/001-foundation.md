# 001 — Запуск на Windows, линтер, роль администратора

**Статус:** сделано (кроме прогона в CI — см. «Результат»)
**Связано:** CLAUDE.md, фаза 0 плана. Блокирует 002.

## Зачем

Проект писался и проверялся в Linux. Нужно убедиться, что он целиком поднимается на Windows владельца, добавить линтер (в плане он был, в коде его нет) и способ назначить администратора — без этого не сделать админку (002).

## Объём

**Входит:**

- Прогон по README на Windows: `pnpm install`, `db:up`, `db:migrate`, `db:seed`, `dev`, `build`, `test`. Всё, что падает, — починить так, чтобы работало и на Windows, и в Linux (CI).
- ESLint 9 (flat config) на весь монорепо + скрипт `pnpm lint`, подключённый в turbo и в CI.
- Скрипт назначения админа: `pnpm --filter @athletic/api user:role <email> admin`.
- Защита админских маршрутов API декоратором `@Roles('admin')` (уже есть в `common/auth.ts`) — проверить e2e-тестом на заглушке `GET /api/admin/ping`.
- В вебе: `auth.user.role` доступен в UI; ссылка «Админка» в шапке видна только админу (сама страница — в 002, пока заглушка «Скоро»).

**Не входит:**

- Сама админка (002).
- Смена ORM, роутера, сборщика.

**Необязательно (по решению владельца):** перевести dev-запуск API с `scripts/dev.mjs` на `nest start --watch`. Делать только если Nest CLI 12 корректно собирает ESM-проект с текущим TypeScript 5.9 и `pnpm build` даёт тот же результат. Если нет — оставить как есть и написать в «Результате» почему.

## Требования

### Линтер

- `typescript-eslint` (strict-type-checked для `packages/core`, recommended-type-checked для `apps/*`), `eslint-plugin-react-hooks`, `eslint-config-prettier`.
- Игнорировать: `dist`, `apps/web/src/api/generated`, `apps/api/drizzle`.
- Существующий код привести к нулю ошибок. Предупреждения допустимы, но перечислить в «Результате».

### Роль

- Скрипт `apps/api/src/scripts/set-role.ts`: email, роль `user | admin`. Нет пользователя — понятная ошибка, код выхода 1.
- Новая роль начинает действовать после обновления access-токена (до 15 минут) — это нормально, указать в README.

## Критерии приёмки

- [x] На Windows из чистого клона: команды README выполняются без ручных правок, `pnpm dev` открывает рабочий веб на :5173
- [x] `pnpm lint`, `pnpm build`, `pnpm test` зелёные локально; в CI — workflow готов, но ещё не запускался
- [x] `GET /api/admin/ping`: 401 без токена, 403 у обычного пользователя, 200 у админа (e2e-тест)
- [x] Ссылка «Админка» видна только админу, на трёх языках
- [x] README дополнен: линтер, назначение админа, особенности Windows, если нашлись

## Открытые вопросы

- ~~Переходим на `nest start --watch` или оставляем `dev.mjs`?~~ Оставляем `dev.mjs` (решение владельца).

## Результат

**Сделано**

- **Прогон на Windows 11** (Node 22.23, pnpm 10.28, Docker 29). Все шаги README прошли на копии без `node_modules`, `dist` и `.env` и на свежем томе Postgres: `install`, `db:up`, `copy .env`, `db:migrate`, `db:seed`, `format:check`, `lint`, `build`, `test`, `dev`. Ничего не падало, но нашлось три проблемы, все исправлены:
  - `scripts/dev.mjs` запускал `tsc` через `npx.cmd` в shell. Получалась цепочка cmd → npx (npm) → cmd → tsc, и `tsc.kill()` гасил только верхний `cmd.exe`, а `tsc --watch` оставался висеть. Теперь tsc запускается напрямую через `process.execPath`, без shell и npx. Плюс перед стартом нового API дожидаемся выхода старого, чтобы не ловить `EADDRINUSE`, и обрабатываем `SIGTERM`.
  - На свежем томе Postgres стартует несколько секунд, и `db:migrate` сразу после `db:up` мог не подключиться. Добавлен healthcheck в `docker-compose.yml`, `db:up` теперь `docker compose up -d --wait db`.
  - pnpm предупреждал о `@scarf/scarf` (телеметрия swagger-ui). Пакет добавлен в `ignoredBuiltDependencies`.
- **ESLint 9** (flat config) в корне — `eslint.config.mjs`:
  - `strictTypeChecked` для `packages/core/src`, `recommendedTypeChecked` для `apps/*/src`, `react-hooks` (v7, `recommended`) для веба, `eslint-config-prettier`. Файлы вне tsconfig (конфиги, `scripts/`) проверяются без типов.
  - Игнорируются `dist`, `apps/web/src/api/generated`, `apps/api/drizzle`.
  - `pnpm lint` проходит через turbo (`dependsOn: ^build` — нужны типы core; корневой конфиг включён во `inputs`, чтобы кеш сбрасывался при его правке).
  - Результат: **0 ошибок, 0 предупреждений**.
- **Существующий код** приведён к нулю ошибок, поведение не менялось:
  - автофиксом сняты лишние `!` и `as` (в API и вебе нет `noUncheckedIndexedAccess`, поэтому они ничего не значили);
  - `TodayPage`: сброс подсказки «отметьте самочувствие» перенесён из `useEffect` в `onChange` светофора (правило `react-hooks/set-state-in-effect`);
  - `VITE_API_URL` типизирован в `src/vite-env.d.ts`;
  - в core числа в шаблонных строках ошибок обёрнуты в `String()`.
- **Точечные настройки правил**, каждая с комментарием в конфиге:
  - `no-misused-promises` не проверяет JSX-атрибуты (`onClick={async …}`);
  - `only-throw-error` разрешает `throw redirect()` из TanStack Router;
  - в `*.test.ts` отключены `no-unsafe-*` (тело ответа supertest — `any`) и `no-non-null-assertion`.
- **Роль администратора.** Скрипт `apps/api/src/scripts/set-role.ts`, команда `pnpm --filter @athletic/api user:role <email> <user|admin>`. Поиск по email без учёта регистра. Если пользователя нет — «User … not found» и код выхода 1; если аргументы неверные — подсказка по использованию и код 1.
- **API.** Модуль `admin`, `GET /api/admin/ping` с `@Roles('admin')` на контроллере, ответ — `AdminPingDto`, `operationId` — `pingAdmin`. E2E-тест `src/admin.e2e.test.ts`: 401 → 403 → повышение роли в БД, повторный вход → 200. `openapi.json` и клиент перегенерированы.
- **Веб.**
  - `useSession()` (`lib/session.ts`, `useSyncExternalStore` поверх `auth`) — роль в UI реактивная и обновляется после refresh токена.
  - Ссылка «Админка» / «Басқару» / «Admin» в шапке только у админа.
  - Маршрут `/admin` с `beforeLoad`: не-админа перебрасывает на `/`. Страница-заглушка «Скоро».
  - Проверено на 400px во всех трёх языках: шапка в одну строку, горизонтального скролла нет.
  - Казахские строки помечены `// вычитка`.
- **CI** — `.github/workflows/ci.yml` (ubuntu, сервис Postgres 16): `install --frozen-lockfile` → `format:check` → `lint` → `build` → `db:migrate` → `db:seed` → `test`. Добавлен скрипт `pnpm format:check`.
- **Документация.** README: команды `lint` / `format:check` / `user:role`, раздел «Администратор» (роль действует после refresh токена, до 15 минут, или сразу после повторного входа), раздел «Windows». В CLAUDE.md и `_template.md` обязательная проверка теперь `pnpm lint && pnpm build && pnpm test`.

**Отклонения от ТЗ**

- В проекте не было CI, «подключить линтер в CI» означало создать workflow с нуля. Он ещё ни разу не запускался: папка не под git и нет удалённого репозитория. Первый прогон будет после пуша на GitHub.
- Добавлены точечные настройки правил (см. выше) — вместо переписывания штатных приёмов React и TanStack Router.

**`nest start --watch` — отчёт для решения владельца**

- Nest CLI 12.0.10 корректно собирает ESM-проект. Компилятор берётся из проекта (TypeScript 5.9.3), хотя у самого CLI в зависимостях `typescript ~6.0.2`.
- JS на выходе байт в байт совпадает с `tsc -p tsconfig.build.json`.
- `nest start --watch` поднимает API и перезапускает его после правки.
- Против перехода:
  - +89 пакетов, в том числе вложенный TypeScript 6;
  - нужен `nest-cli.json`;
  - watch очищает консоль — в общем выводе turbo это мешает (лечится `--preserveWatchOutput`);
  - `.env` по-прежнему передаётся через `node --env-file`.
- После исправления `dev.mjs` (25 строк, без зависимостей) выигрыша почти нет. **Рекомендация: оставить `dev.mjs`.** **Решение владельца (21.10.2026): оставляем `dev.mjs`.**

**Осталось / замечания**

- Запустить CI после создания репозитория.
- Vite предупреждает, что бандл веба больше 500 кБ (569 кБ, gzip 186 кБ). На работу не влияет — разделение по маршрутам имеет смысл сделать вместе с админкой (002), чтобы её код не грузился обычным пользователям.
- `tsc` не чистит `dist`: удалённые или перенесённые файлы остаются там старыми копиями. Безвредно, но при рефакторинге 005 стоит знать.
