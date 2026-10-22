# Athletic

Тренировки с периодизацией, журнал подходов и простое КБЖУ. Веб сейчас, Flutter потом — на том же API.

```
apps/
  api/      NestJS 12 + Drizzle ORM + PostgreSQL — вся логика планирования на сервере (DDD)
  web/      React 19 + Vite + Tailwind 4 + TanStack Router/Query + i18next, ru / kk / en (FSD)
  mobile/   (фаза 3) Flutter — клиент генерируется из того же openapi.json
packages/
  core/     чистые расчёты: 1ПМ, рабочий вес, правила прогрессии, КБЖУ. Покрыты тестами
```

Правила проекта для агента — [CLAUDE.md](CLAUDE.md). Задачи — ТЗ в [docs/tasks](docs/tasks) по [шаблону](docs/tasks/_template.md).

### Архитектура

- **API** — модули-контексты `identity`, `catalog`, `training` в `apps/api/src/modules`, внутри каждого слои `domain` → `application` → `infrastructure` / `interface/http`. Бизнес-правила — в агрегатах домена (`UserProgram`, `SessionPlan`, `WorkoutLog`, `OneRepMax`), они покрыты unit-тестами без базы. Общее — в `apps/api/src/shared` (`kernel`, `http`, `db`, `config`).
- **Веб** — Feature-Sliced Design: `app → pages → widgets → features → entities → shared`, импорт только вниз, у каждого слайса публичный `index.ts`, алиасы `@/…`.
- Правила импорта проверяются в `pnpm lint`: ESLint `no-restricted-imports` для домена и use cases API, [steiger](https://github.com/feature-sliced/steiger) для слоёв веба. Подробно — в [CLAUDE.md](CLAUDE.md).

## Запуск (Windows / macOS / Linux)

Нужны Node 22+, pnpm 10 (`corepack enable`) и PostgreSQL 16 — проще всего через Docker Desktop.

```bash
pnpm install
pnpm db:up                       # Postgres в Docker, ждёт готовности базы (или свой локальный, см. ниже)
copy apps\api\.env.example apps\api\.env      # macOS/Linux: cp apps/api/.env.example apps/api/.env
pnpm db:migrate                  # создать таблицы
pnpm db:seed                     # упражнения + программа «Стритлифтинг»
pnpm --filter @athletic/api db:import:exercises   # каталог ~880 упражнений с картинками (после сида; можно повторять)
pnpm dev                         # API :3000 и веб :5173 вместе
```

Открыть http://localhost:5173 — регистрация → «Программы» → «Стритлифтинг» → «Начать программу».
Документация API (Swagger): http://localhost:3000/api/docs

Без Docker: создайте в своём Postgres пользователя и базу `athletic` / `athletic` и поправьте `DATABASE_URL` в `apps/api/.env`.

### Windows

- Команды те же, работают и в PowerShell, и в cmd, и в Git Bash. `copy` в PowerShell — псевдоним `Copy-Item`, строка выше подходит как есть.
- Docker Desktop должен быть запущен до `pnpm db:up`, иначе `docker compose` не найдёт движок.
- Переводы строк — LF и в репозитории, и в рабочей копии (`.gitattributes`: `eol=lf`), так что `core.autocrlf` не мешает. Prettier ждёт LF: файл с CRLF не пройдёт `pnpm format:check`.
- `pnpm dev` останавливается по Ctrl+C целиком: API-цикл запускает `tsc --watch` напрямую через node, без промежуточных `cmd.exe`, поэтому висящих процессов не остаётся.
- Если порт 5432 занят локальным Postgres, остановите его службу или поменяйте порт в `docker-compose.yml` и `DATABASE_URL`.

## Администратор

```bash
pnpm --filter @athletic/api user:role you@example.com admin   # вернуть обратно: ... user
```

Пользователь должен быть уже зарегистрирован. Админка — `/admin`: упражнения и программы с переводами на ru / kk / en, редактор правил прогрессии с предпросмотром цикла. Роль записана в access-токене, поэтому начинает действовать после его обновления — до 15 минут, или сразу после выхода и повторного входа. Админу в шапке видна ссылка «Админка». Маршруты API под `/api/admin` закрыты декоратором `@Roles('admin')`.

## Команды

| Команда                                           | Что делает                                                                                                                                                  |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                                        | API (пересборка на лету) + веб + core в watch-режиме                                                                                                        |
| `pnpm build`                                      | Сборка всего                                                                                                                                                |
| `pnpm test`                                       | Тесты core и e2e-тесты API (нужна мигрированная и засиженная БД)                                                                                            |
| `pnpm lint`                                       | ESLint 9 по всем пакетам (typescript-eslint с типами, react-hooks) + steiger для веба                                                                       |
| `pnpm format` / `pnpm format:check`               | Prettier: исправить / только проверить (так делает CI)                                                                                                      |
| `pnpm db:migrate` / `pnpm db:seed`                | Миграции / стартовые данные (сид добавляет только недостающее, правки админки целы)                                                                         |
| `pnpm --filter @athletic/api db:import:exercises` | Каталог free-exercise-db: после `db:seed` и после обновления переводов; повтор ничего не меняет, правки админки не трогает, картинки — в `apps/api/storage` |
| `pnpm api:client`                                 | После изменений в API: заново собрать `openapi.json` и типизированный клиент для веба                                                                       |
| `pnpm --filter @athletic/api db:generate`         | После изменения `apps/api/src/shared/db/schema.ts`: создать новую миграцию                                                                                  |
| `pnpm --filter @athletic/api user:role`           | Назначить роль: `<email> admin` или `<email> user`                                                                                                          |
| `pnpm --filter @athletic/api db:seed:history`     | Dev: пересоздать историю тренировок пользователя (`<email> [n]`)                                                                                            |

## Как устроено планирование

1. 1ПМ не проходка, а оценка: «вес × повторения до отказа», среднее формул Эпли, Бжицки и Ломбарди.
2. Рабочий вес = 1ПМ × % из таблицы для (повторения + запас): +1 повтор при 3 подходах, +2 при 5+, чтобы все подходы шли впритык.
3. Дальше умножаются `intensity` правила (калибровка: объёмный 5×10 ≈ 65%) и `repTolerance` упражнения (турник < брусья < жим, для 6+ повторений).
4. Турник и брусья считаются от веса тела + отягощения, приложение показывает только отягощение.
5. 1ПМ меняется по методу прогрессии варианта программы. У силового стритлифтинга это «итог волны»: весь блок веса идут по плану волны, после блока приложение рекомендует +2,5 или +5 кг, атлет подтверждает ([SPEC](docs/specs/progression-wave-review.md); итог волны — ТЗ 010–011). Подсобка и паузные подходы 1ПМ не меняют.
6. Нет 1ПМ (ноги, арм, замена упражнения) → человек сам выбирает вес, первая тренировка задаёт 1ПМ.
7. Светофор восстановления пока только записывается в тренировку и план не меняет.

Все пороги — в `packages/core/src/load.ts`, `progression.ts` и `wave-review.ts` (`DEFAULT_*_SETTINGS`).

### Dev-данные

`pnpm --filter @athletic/api db:seed:history <email> [n]` — n тренировок назад от сегодня через настоящие use cases. Перед заполнением стирает тренировки, программы, 1ПМ и вес тела этого пользователя, поэтому после смены правил достаточно запустить её ещё раз. Пользователь должен быть зарегистрирован.

Удалить dev-пользователей целиком (со всеми их данными — каскадом):

```bash
docker compose exec db psql -U athletic -d athletic -c "delete from users where email like '%.dev@example.com'"
```

Программа и её правила — `apps/api/src/shared/db/seed/streetlifting.ts`; подсобка, ноги и арм там пока с черновыми схемами.

## Что дальше по плану

- Казахские названия упражнений и программ — заполнить в админке (`/admin`), пока показывается русский. Пользовательский конструктор программ — на основе редактора из админки.
- Прогресс: графики 1ПМ и веса тела. КБЖУ: дневник питания на расчётах из `core/nutrition.ts`.
- Google-вход, лендинг, PWA.
