# 005 — Архитектура: FSD на фронте, DDD на бэке

**Статус:** сделано
**Порядок:** после 001, **до 002 и 003** — иначе админку и прогресс придётся переносить в новую структуру второй раз.
**Связано:** CLAUDE.md (обновляется в рамках этой задачи)

## Зачем

Сделать структуру показательной и предсказуемой до того, как кода станет в разы больше: у каждого куска кода одно очевидное место, а зависимости идут в одну сторону. Фронт — Feature-Sliced Design, бэк — DDD с явными bounded contexts.

Главное ограничение: **это чистый рефакторинг**. Поведение, контракт API и внешний вид не меняются.

## Объём

**Входит:**

- Фронт: перенос `apps/web/src` на слои FSD, публичные API слайсов, алиасы путей, линтер границ.
- Бэк: перенос `apps/api/src` на модули-контексты со слоями domain / application / infrastructure / interface; бизнес-правила — из сервисов в агрегаты; unit-тесты домена без БД.
- Обновление CLAUDE.md и README под новую структуру.

**Не входит:**

- Новые функции, новые эндпоинты, правки дизайна.
- CQRS, шина событий, event sourcing, микросервисы, отдельные пакеты под каждый контекст.
- Изменение схемы БД (миграций быть не должно).
- Перенос `packages/core` внутрь API: он остаётся общим расчётным ядром для API, веба и будущего Flutter.

## Требования — фронт (FSD)

### Слои и раскладка текущего кода

```
src/
  app/        входная точка, провайдеры (QueryClient, Router), роутер, глобальные стили
  pages/      auth, today, programs, start-program
  widgets/    app-shell (шапка + навигация), cycle-strip, exercise-card, workout-result
  features/   auth (вход, регистрация, выход), select-language, start-program,
              rate-readiness, log-set, swap-exercise, log-workout
  entities/   session (текущий пользователь и токены), exercise, program,
              cycle (фазы, PHASE_COLOR, phaseOf), readiness
  shared/     api (http.ts + generated), ui (Button, Field, ErrorNote, Spinner),
              lib (форматирование кг, errorText), i18n, config
```

Раскладка — ориентир; если при переносе слайс явно просится в другой слой, переносить по правилам FSD и объяснить в «Результате».

### Правила

- Импорт только вниз: `app → pages → widgets → features → entities → shared`. Между слайсами одного слоя импортов нет.
- У каждого слайса публичный API — `index.ts`; снаружи импорт только из него, не из внутренних файлов.
- Сегменты внутри слайса: `ui`, `model`, `api`, `lib`, `config` — только нужные, без пустых папок.
- Алиасы: `@/app`, `@/pages`, … `@/shared` (vite + tsconfig).
- Сгенерированный orval-клиент — в `shared/api/generated`, `orval.config.ts` поправить. Хуки запросов можно реэкспортировать из `entities/*/api` с понятными именами, но не оборачивать без нужды.
- Переводы: общие строки — в `shared/i18n`. Строки конкретного слайса можно держать рядом с ним, но тип ключей по-прежнему выводится из русского.
- Линтер границ: `steiger` (официальный линтер FSD) в `pnpm lint`, без отключённых правил. Если какое-то правило мешает по делу — отключить точечно с комментарием и упомянуть в «Результате».

## Требования — бэк (DDD)

### Bounded contexts

```
src/
  modules/
    identity/   пользователи, роли, пароли, access/refresh-токены
    catalog/    упражнения, шаблоны программ, переводы контента
    training/   программа пользователя, план на день, тренировки, 1ПМ, вес тела
  shared/
    config, db (Drizzle-клиент и schema.ts), http (guard, декораторы, locale,
    маппинг доменных ошибок в HTTP), kernel (базовые типы: Id, DomainError)
```

Внутри каждого модуля:

```
domain/          агрегаты, value objects, доменные ошибки, интерфейсы репозиториев (порты)
application/     use cases — по одному классу на сценарий
infrastructure/  Drizzle-репозитории, scrypt-хешер, JWT-сервис
interface/http/  контроллеры и DTO (class-validator + swagger)
<module>.module.ts
```

### Правила

- `domain` не импортирует Nest, Drizzle, `express`, DTO. Можно `@athletic/core` и `shared/kernel`.
- `application` зависит от портов домена, а не от конкретных репозиториев; реализации подставляются через DI-токены в `<module>.module.ts`.
- Контроллеры тонкие: DTO → вызов use case → маппинг в ответный DTO. Никаких запросов к БД в контроллерах (сейчас `getMe` и `updateMe` ходят в БД напрямую — убрать).
- Модули общаются между собой через application-сервисы или порты, а не через чужие таблицы. Например, `training` получает данные упражнения и программы через порт `CatalogReader`, который реализует `catalog`.
- Доменные ошибки (`NotCurrentSessionError`, `BodyweightRequiredError`, `EmailTakenError`, …) — классы в домене; один exception filter в `shared/http` переводит их в **те же коды и статусы, что сейчас** (`not_the_current_session` → 400, `email_taken` → 409 и т.д.).
- `schema.ts` остаётся одним файлом в `shared/db`. Разносить таблицы по модулям — только если drizzle-kit продолжает генерировать миграции без изменений.

### Агрегаты training — что переносится из `TrainingService`

- **UserProgram** — позиция в цикле (блок, неделя, следующая тренировка), выбранные упражнения, статус. Методы: `currentSession(template)`, `advance(template)` (следующая тренировка → неделя → блок → завершение), `abandon()`.
- **SessionPlan** (value object) — план тренировки, собирается функциями core из шаблона, 1ПМ и веса тела. Логика «нужен 1ПМ / заменено упражнение / разгрузка» живёт здесь, а не в сервисе.
- **WorkoutLog** — фиксация факта: проверка, что это текущая тренировка, что упражнение разрешено в слоте, расчёт общего веса для упражнений с отягощением, итог по каждому упражнению через `evaluateSession` и `nextOneRepMax`.
- **OneRepMax** — значение с правилом округления; одно место, где решается «задать / повысить / оставить / понизить».

Use cases: `StartProgram`, `GetTodayPlan`, `LogWorkout`, `SetOneRepMaxes`, `AddBodyMetric`, `GetActiveProgram`; в identity — `Register`, `Login`, `RefreshSession`, `Logout`, `GetMe`, `UpdateMe`; в catalog — `ListExercises`, `ListPrograms`, `GetProgram`, `CopyProgram`.

## Критерии приёмки

- [x] `apps/api/openapi.json` после `pnpm api:client` побайтно совпадает с текущим (контракт не изменился), `apps/web/src/shared/api/generated` отличается только путём
- [x] Существующий e2e `training.e2e.test.ts` проходит без изменения проверок (менять можно только импорты)
- [x] Новые unit-тесты домена без БД и без Nest: `UserProgram.advance` (переход недели, блока, завершение), `WorkoutLog` (не текущая тренировка, недопустимое упражнение, нужен вес тела, первая тренировка задаёт 1ПМ, недобор понижает 1ПМ)
- [x] В `domain/` нет импортов `@nestjs/*`, `drizzle-orm`, `express` — проверяется правилом ESLint `no-restricted-imports` по путям
- [x] `steiger` без ошибок; кросс-импорты между слайсами одного слоя отсутствуют
- [x] `drizzle-kit generate` не создаёт новую миграцию
- [x] Веб визуально не изменился: скриншоты экранов «Вход», «Сегодня», «Результат» на 400px до и после совпадают (сравнить и приложить в «Результат»)
- [x] CLAUDE.md: разделы «Структура» и «Код» описывают FSD и DDD с правилами импорта; README обновлён
- [x] `pnpm lint && pnpm build && pnpm test` зелёные

## Как делать

1. Сначала бэк, потом фронт, отдельными коммитами по контексту / слою, чтобы каждый шаг был зелёным.
2. Перед переносом снять эталоны: копия `openapi.json`, скриншоты.
3. Переносить без улучшений по пути. Замеченное — списком в «Результат», не исправлять молча.

## Открытые вопросы

- Нет.

## Результат

Чистый рефакторинг: поведение, контракт API и внешний вид не изменились. Шесть коммитов, после каждого `lint`, `build` и `test` зелёные: `shared` → `identity` → `catalog` → `training` → веб → документация.

**Как проверено, что ничего не изменилось**

- `openapi.json` после каждого шага сравнивался с эталоном побайтно — **совпадает**. Сгенерированный клиент сравнивался с эталоном через `diff -r` — **содержимое то же**, сменилась только папка (`src/api/generated` → `src/shared/api/generated`).
- **Зонд поведения** (сверх ТЗ). Сценарий из 111 запросов прогонялся против эталонного коммита (отдельный worktree) и против нового кода, ответы сравнивались после нормализации id, токенов и дат — **совпадают**. Сценарий покрывает:
  - все коды ошибок: `email_taken`, `invalid_credentials`, `invalid_refresh_token`, `program_not_found`, `unknown_variant`, `unknown_exercise:…`, `reps_out_of_range`, `bodyweight_required`, `user_program_not_found`, `not_the_current_session`, `unknown_session_exercise:…`, `exercise_not_allowed_here`;
  - откат транзакции старта программы;
  - 26 тренировок с исходами `complete`, `nearMiss`, `miss`, `firstSession`, заменами упражнений и переходом в следующий блок;
  - второго пользователя без веса тела, с выбранным упражнением в слоте (`choices`).
- Скриншоты «Вход», «Сегодня», «Результат» на 400px (`prefers-reduced-motion`, один и тот же скриптовый сценарий): **0 отличающихся пикселей**, PNG до и после совпадают байт в байт. Приложены: [вход](assets/005/login-400px.png), [сегодня](assets/005/today-400px.png), [результат](assets/005/result-400px.png).
- Ручная проверка: «Программы», старт программы, подсказка про светофор, смена языка, выход, вход с ошибкой, ссылка и страница админки, refresh токена после 401.
- `training.e2e.test.ts` не менялся. В `admin.e2e.test.ts` (из 001) поменялись только импорты.
- `drizzle-kit generate`: «No schema changes».
- Итог: `pnpm lint && pnpm build && pnpm test` зелёные. Тесты: core — 17, API — 23 (19 новых доменных и 4 e2e).

**Бэк**

- `modules/identity`:
  - domain: `User`, `normalizeEmail`, ошибки, порты `UserRepository`, `RefreshTokenRepository`, `PasswordHasher`, `TokenService`;
  - use cases: `Register`, `Login`, `RefreshSession`, `Logout`, `GetMe`, `UpdateMe` и общий `SessionIssuer`;
  - адаптеры: Drizzle, scrypt, JWT.
- `getMe` / `updateMe` больше не ходят в БД из контроллера: они в `MeController` и вызывают use cases.
- `modules/catalog`: use cases `ListExercises`, `ListPrograms`, `GetProgram`, `CopyProgram`; `CatalogReaderService` для других модулей.
- `modules/training`:
  - агрегаты `UserProgram` (`currentSession`, `advance`, `abandon`, `assertStartable`), `WorkoutLog`;
  - value objects `SessionPlan` (логика «нужен 1ПМ / замена / разгрузка»), `OneRepMax` (округление и единственное место решения «задать / повысить / оставить / понизить»);
  - use cases `StartProgram`, `GetTodayPlan`, `LogWorkout`, `SetOneRepMaxes`, `AddBodyMetric`, `GetActiveProgram`, плюс `GetUserProgram` и `ListOneRepMaxes` — для эндпоинтов, которых не было в списке;
  - транзакции через `TrainingUnitOfWork`: в транзакции используются те же репозитории, привязанные к `tx`.
- `training` читает каталог через порт `CatalogReader`. Его реализует `CatalogReaderService`, привязка через `useExisting` с `satisfies`, так что компилятор проверяет, что сервис подходит под порт.
- Доменные ошибки → `DomainErrorFilter` в `shared/http`: тот же статус и то же тело (`{ message, error, statusCode }`), что раньше отдавал Nest.
- ESLint `no-restricted-imports`:
  - в `modules/*/domain` запрещены `@nestjs/*`, `drizzle-orm`, `express`, DTO, другие слои и всё из `shared`, кроме `kernel`;
  - в `modules/*/application` запрещены Drizzle, express, infrastructure, interface и DTO.
  - Правила проверены пробным файлом.
- `schema.ts` остался одним файлом в `shared/db`.

**Веб**

- Слои FSD с публичными `index.ts`, алиас `@/*` (vite + tsconfig), orval пишет в `shared/api/generated`, точка входа — `src/app/main.tsx`.
- В `pnpm lint` добавлен steiger 0.7.0 с плагином 0.8.0 (пара от 25.09; steiger 0.8.0 вышел 20.10, его не брал, потому что вышел накануне).
- `shared/ui` разнесён по файлам (Button, Field, ErrorNote, Spinner, Logo). `kg` и `errorText` — в `shared/lib`.

**Отклонения от ТЗ и почему**

1. **identity — три Nest-модуля** (`IdentityModule`, `ProfileModule`, `AdminModule`). Порядок модулей задаёт порядок путей и схем в `openapi.json`. Чтобы файл совпал побайтно, `/me` (профиль) регистрируется после каталога, а `/admin` — последним. Bounded context один, модуля три; правило записано в `app.ts` и CLAUDE.md. Заглушка `/admin/ping` живёт в identity, потому что проверяет роли. В 002 админские контроллеры логичнее класть в `catalog`.
2. **Токены в `entities/session`, а не в `shared/api/http.ts`**: `shared` не может импортировать `entities`. HTTP-клиент читает и обновляет токены через `bindAuth()`, сессию к нему подключает `app/main.tsx`. Логика refresh не менялась (проверено вручную на 401).
3. **Добавлен `entities/workout`** (`SetEntry`, `ExerciseEntry`, `initialEntry`), которого нет в раскладке. Это модель ввода подходов. Ею пользуются `log-set`, `swap-exercise`, `log-workout` и `widgets/exercise-card`, а импорт между фичами запрещён.
4. **`entities/exercise` не создавал**: класть туда нечего. Типы упражнения приходят из `shared/api`, карточка упражнения — это виджет. Пустой слайс противоречит правилу «без пустых папок». Появится, когда будет своя логика, например в 002.
5. **`ProgramCard`** вынесена из страницы в `entities/program/ui`, а `Logo` — в `shared/ui`: им нужно место, доступное и странице входа, и `app-shell`. Форма старта получает уже загруженную программу, загрузку и ошибку показывает страница.
6. **Steiger, `fsd/insignificant-slice`** отключено точечно для 12 слайсов из раскладки ТЗ, с комментарием в `apps/web/steiger.config.ts`. Правило требует слить слайс с единственным потребителем. Раскладка из ТЗ даёт 10 таких слайсов, steiger считает ссылки транзитивно и ещё 2 сущности под ними тоже считает одноразовыми. Остальные правила (`forbidden-imports`, `public-api`, `no-cross-imports` и т.д.) включены и проходят. **Решение за владельцем:** оставить так (часть слайсов понадобится в 002/003) или после 003 слить с потребителями те, что так и останутся одноразовыми.

**Замечено, но не исправлено (вне рефакторинга)**

1. **Замена упражнения перезаписывает чужой 1ПМ.** Если у планового упражнения в слоте нет 1ПМ, а пользователь заменил его на альтернативу, у которой 1ПМ есть, то 1ПМ альтернативы заменяется показанным результатом и может понизиться. Пример: жим ногами без 1ПМ, присед с 1ПМ 150, присел 100×5 → 1ПМ приседа 115,5. Комментарий в старом коде обещал «keep it», а правило в CLAUDE.md — «упражнение заменено → первая тренировка задаёт 1ПМ». Поведение зафиксировано тестом «as before 005», **нужно решение владельца**.
2. **Быстрые нажатия теряются.** Отметки подходов и ± повторений обновляют запись через состояние из текущего рендера, поэтому несколько нажатий до перерисовки теряются. Пальцем не воспроизводится, но автотест на это наткнулся. Лечится функциональным `setState` в `exercise-card`.
3. **Порядок 1ПМ случайный.** `GET /me/one-rep-maxes` без `ORDER BY` отдаёт строки в физическом порядке Postgres.
4. **`PATCH /me` с пустым телом отдаёт 500** (Drizzle: «No values to set»).
5. **`GET /me` для удалённого пользователя отдаёт 500.** Так же для программы пользователя, чей шаблон удалён. Поведение сохранено, места помечены комментариями.
6. **ТЗ 003 ссылается на `TrainingService.setOneRepMaxes / logWorkout`.** Теперь это use cases `SetOneRepMaxes` и `LogWorkout`, а 1ПМ записывается одним методом `OneRepMaxRepository.upsert` — туда и добавлять историю.
