# Athletic — памятка для агента

Приложение для силовых тренировок с периодизацией (циклы, волны повторений, разгрузки), журналом подходов и простым КБЖУ. Сначала веб, потом мобилка на Flutter на том же API. Автор методики — владелец проекта (стритлифтинг, армрестлинг, объёмные и лифтерские программы).

План продукта и решения — в документе «Athletic — план реализации» (claude.ai). Задачи приходят в виде ТЗ в `docs/tasks/`.

## Структура

```
apps/api      NestJS 12 (ESM) + Drizzle ORM + PostgreSQL 16, Swagger → openapi.json. DDD, см. ниже
apps/web      React 19 + Vite 7 + Tailwind 4 + TanStack Router/Query + i18next. Feature-Sliced Design
packages/core чистые функции расчётов, без зависимостей; общий для API, веба и Flutter
packages/tokens дизайн-токены (W3C DTCG) → Style Dictionary → CSS, Tailwind, TS, Dart
docs/design   утверждённые исходники дизайна: токены, эталонные компоненты, лого, макеты экранов
docs/tasks    ТЗ: NNN-название.md
```

### API — bounded contexts (`apps/api/src`)

```
modules/
  identity/   пользователи, роли, пароли, токены; /auth, /me (профиль), /admin
  catalog/    упражнения, шаблоны программ, переводы контента
  training/   программа пользователя, план на день, тренировки, 1ПМ, вес тела; /me/*
    domain/          агрегаты и value objects, доменные ошибки, порты (интерфейсы репозиториев)
    application/     use cases — один класс на сценарий (StartProgram, LogWorkout, …)
    infrastructure/  Drizzle-репозитории, scrypt, JWT, привязки портов
    interface/http/  контроллеры, DTO, мапперы view → DTO
    <module>.module.ts, index.ts — публичный API модуля для других модулей
shared/
  kernel/     DomainError, Id, pickTranslation, isoToday — единственное из shared, что можно домену
  http/       AuthGuard, @Public / @Roles / @CurrentUser, RequestLocale, DomainErrorFilter, UnhandledErrorFilter (лог без параметров SQL)
  health/     /api/health/live и /ready, Drain — остановка по SIGTERM (059)
  db/         Drizzle-клиент, schema.ts (один файл на все таблицы), migrate, seed
  config/     переменные окружения; NODE_ENV=production — строгие проверки при старте (059)
app.ts        корневой модуль; порядок модулей = порядок путей в openapi.json
```

Правила (для `domain/` и `application/` их проверяет `no-restricted-imports` в ESLint):

- `domain/` — чистый TypeScript: только `@athletic/core` и `shared/kernel`. Никаких `@nestjs/*`, `drizzle-orm`, `express`, DTO и других слоёв. Бизнес-правила живут здесь: `UserProgram` (позиция в цикле, `advance`), `SessionPlan` (план из core), `WorkoutLog` (проверка записи, итоги), `OneRepMax` (задать / повысить / оставить / понизить). Unit-тесты домена — рядом, без БД и Nest.
- `application/` зависит от портов домена, а не от Drizzle. Реализации подставляются через DI-токены в `<module>.module.ts`. Транзакции в training — через `TrainingUnitOfWork.transaction()`.
- Контроллеры тонкие: DTO → use case → маппер в ответный DTO. Запросов к БД в контроллерах нет.
- Модули общаются через публичный `index.ts` и порты, не через чужие таблицы: `training` читает каталог через порт `CatalogReader`, его реализует `CatalogReaderService` из `catalog`.
- Доменные ошибки — классы с `code` и `kind` (`invalid` → 400, `notFound` → 404, `conflict` → 409, `unauthorized` → 401, `forbidden` → 403, `tooMany` → 429). `DomainErrorFilter` отдаёт их с тем же телом, что отдавал бы Nest.
- Новый модуль подключается в `app.ts` с оглядкой на порядок: от него зависят `openapi.json` и сгенерированные клиенты.

### Веб — Feature-Sliced Design (`apps/web/src`)

```
app/        точка входа, провайдеры, роутер, глобальные стили, привязка сессии к API-клиенту
pages/      auth, today (неделя), workout (тетрадь: тренировка недели и свободная), exercise (карточка), programs, start-program,
            progress (график 1ПМ, вес тела, история),
            admin-exercises, admin-programs
widgets/    app-shell (шапка, меню профиля, BottomNav), admin-shell, cycle-wave, week-strip, workout-notebook,
            workout-result, program-editor (переиспользуемый редактор шаблона: админка, потом конструктор)
features/   auth, select-language, select-theme, start-program, rate-readiness (ReadinessLights),
            log-set (SetRow, LowerHint — подсказка снижения), log-workout, advance-week, pick-exercise
            (общий выбор упражнения и «Мой зал»), rest-timer, workout-draft, remember-changes, program-version,
            correct-workout
entities/   session (пользователь и токены), cycle (цвет фазы, позиция в волне), one-rep-max (шкала),
            workout (тетрадь: модель тренировки и её правки), program (модель черновика для редактора), exercise (форма, справочники)
shared/     api (http.ts + generated), ui (кит 006 + формы 002), lib (cn, formatKg, parseDecimal,
            theme, errorText, FieldErrors, LocalizedText), i18n
```

- Импорт только вниз: `app → pages → widgets → features → entities → shared`. Между слайсами одного слоя импортов нет.
- Снаружи слайса — только через его `index.ts` и алиасы `@/pages/…`, `@/entities/…`, `@/shared/…`. Внутри слайса — относительные пути.
- Сегменты: `ui`, `model`, `api`, `lib`, `config` — только нужные, без пустых папок.
- Границы проверяет `steiger` (часть `pnpm lint`, конфиг — `apps/web/steiger.config.ts`).

## Команды

```bash
pnpm install
pnpm db:up            # Postgres в Docker
pnpm db:migrate       # применить миграции
pnpm db:seed          # упражнения + «Стритлифтинг»: только недостающее, правки из админки не трогает
pnpm --filter @athletic/api db:import:exercises   # каталог free-exercise-db (024): после db:seed; повтор — 0 изменений; картинки в apps/api/storage
pnpm --filter @athletic/api db:seed:history <email> [n]   # dev: n тренировок назад от сегодня через настоящие use cases
pnpm dev              # API :3000 (+ /api/docs) и веб :5173 (прокси /api)
pnpm lint && pnpm build && pnpm test   # обязательно перед тем, как считать задачу сделанной
pnpm --filter @athletic/api user:role <email> admin   # назначить админа (действует после refresh токена)
pnpm --filter @athletic/api db:clean-tests [--yes]    # тестовые аккаунты @example.com: без флага только список; --yes — удалить (после pg_dump)
pnpm api:client       # после ЛЮБОГО изменения API: openapi.json + клиент для веба
pnpm --filter @athletic/api db:generate   # после изменения schema.ts → новая миграция
pnpm check:design     # нет ручных цветов в apps/web/src (в CI)
pnpm --filter @athletic/web storybook     # :6006, все компоненты в обеих темах; build-storybook — в CI
pnpm --filter @athletic/web icons         # favicon, PWA-иконки и manifest из public/brand/athletic-app-icon.svg
pnpm share [ngrok|cloudflare]             # собрать и открыть наружу через туннель для тестировщиков (docs/sharing.md)
bash scripts/check-prod.sh                # после pnpm build: прод-запуск из dist без dev-пакетов (в CI)
```

`apps/api/.env` создаётся из `.env.example`. E2E-тесты API идут в отдельной базе `athletic_test` (`TEST_DATABASE_URL` или `<база>_test` рядом с `DATABASE_URL`): её создаёт, мигрирует и засевает сам `pnpm test`, имя без `_test` — отказ; рабочая база тестами не пишется. Вход ограничен: 5 неудач на пару почта+IP и 50 на IP за 15 минут → 429 `too_many_attempts` с `Retry-After`.

На сервере (059, [docs/operations.md](docs/operations.md)) — после `pnpm build` команды из `dist` без `tsc` и без `.env`: `start:prod`, `migrate`, `seed`, `import:exercises`, `import:off`, `set-role`. Новая переменная окружения — в `config.ts`, `.env.example` и таблицу `docs/operations.md`.

## Правила домена (не нарушать)

- **Веса считает только сервер.** Клиент показывает план из `GET /me/today` и отправляет факт в `POST /me/workouts`. Сервер пересчитывает план сам и сверяет `sessionId`.
- **Одна тренировка — одна запись.** Клиент создаёт `clientId` один раз при открытии тренировки и шлёт его же при повторах. `LogWorkout` блокирует строку `user_programs` (`FOR UPDATE`) на всю транзакцию. Повтор с тем же ключом ничего не пишет и отвечает тем же телом с кодом 200; тот же ключ на другую тренировку — 409 `client_id_reused`.
- **Даты — локальные с клиента** (`YYYY-MM-DD`): тренировка, вес тела, старт программы. Сервер принимает их в окне от «сегодня по UTC − 2 дня» до «+1 день» (`assertLocalDate`, иначе 400 `performed_on_out_of_range`). «Сегодня» сервер берёт у `Clock`; `isoToday()` — только для скриптов и сида. На вебе — `localIsoDate()` из `shared/lib`, не `toISOString()`.
- **Неделя блока — любой порядок** (`weekStatus` в core, SPEC notebook N1–N4). Сделано = тренировки этой недели (`workouts` по блоку и неделе), пропущено = `session_skips`. Записать можно любую тренировку недели, которая ещё не сделана и не пропущена, иначе 400 `session_not_available`. Неделя закрывается сама, когда открытых не осталось, или по `POST /me/week/advance` (оставшиеся — пропуски); закрытие — `WeekCloser` (следующая неделя, блок с итогом волны, конец). `next_session_position` больше ничего не решает. В итоге волны пропуск = «не записано», и считаются только сессии, где упражнение основное.
- **Тренировка записывается как была** (016). В слот можно поставить любое упражнение каталога; упражнение без `sessionExerciseId` — добавленное: подходы хранятся, исхода и 1ПМ нет. Подходов 0–20, порядок = порядок массива (`set_logs.position`), слот, которого нет в теле, не делался. Отдых — `restToStore` (15–900 с). Свободная тренировка (`kind: free`) — без программы и недели, 1ПМ не меняет никогда. «В прошлый раз» (`lastTime` в плане, `GET /me/exercises/:id/last`) — подходы последней тренировки любого вида с этим упражнением. Итог волны берёт подходы слота по `set_logs.session_exercise_id`.
- **Шаблон и экземпляр раздельно:** `programs → program_sessions → session_exercises` (шаблон), `user_programs` (у пользователя: вариант, блок, неделя, личная версия).
- **Личная версия программы** (`user_programs.overrides`, core `overrides.ts`, 017): правки по id слотов шаблона (упражнение, подходы, скрыт, место) и свои слоты (`added`, подсобка с правилом `free`). План строится из `UserProgram.slotsOf(session)` (`applyOverrides`); шаблон автора не меняется, правка к удалённому автором слоту исчезает. Выбор «упражнения на выбор» при старте — тоже правка. «Запомнить в программе?» — `diffWorkout` по плану, сохранённому с тренировкой (`workouts.planned_slots`), затем `mergeOverrides`; итог волны — по эффективным слотам.
- **Правила прогрессии** — JSON в `session_exercises.rules` по ключу варианта (`strength`, `volume`). Типы и логика — `packages/core/src/progression.ts`: `repWave`, `blockStep`, `straight`, `percentWeeks`. Новый тип добавляется сначала в core с тестами.
- **1ПМ** — оценка: среднее Эпли, Бжицки и Ломбарди (`core/strength.ts`). Проходки не нужны.
- **Рабочий вес** = 1ПМ × %(повторения + запас) × `intensity` правила × `repTolerance` упражнения (для 6+ повторений). Запас: +1 при 3 подходах, +2 при 5+. Округление до 1,25 кг.
- **Турник и брусья** (`bodyweightLoaded`): 1ПМ и расчёт — от веса тела + отягощение; пользователю показывается только отягощение.
- **1ПМ меняется по методу прогрессии варианта** (`programs.progression`, типы и логика — `packages/core/src/progression-method.ts`, `wave-review.ts`). `waveReview` — только через итог волны после блока ([SPEC](docs/specs/progression-wave-review.md)); `none` — никогда. Внутри блока выполненная тренировка, недобор и провал 1ПМ не меняют, но исход и недобор пишутся в `workout_exercise_results` — это факты для итога. Подсобка (`accessory`) и подходы с модификаторами (паузы) 1ПМ не меняют никогда. Метод и прибавки варианта задаёт автор в редакторе программы (`/admin/programs`, `ProgressionField`); редактор всегда отправляет `progression` целиком.
- **Итог волны** (`cycle_reviews`, `CycleReviewer`). Тренировка, которая переводит программу в новый блок, создаёт в той же транзакции по строке на каждое основное упражнение варианта `waveReview`: факты, рекомендацию и варианты решения. Слоты с модификаторами в итог не входят; после последнего блока итога нет. Решение (`POST /me/cycle-review`) пересчитывает 1ПМ так, что самая тяжёлая неделя волны растёт ровно на Δ, и пишет точку истории с источником `review`. Нерешённый итог закрывается как «оставить» (`auto`) при первой тренировке нового блока или смене программы. Прибавки без согласия атлета нет.
- **Первая тренировка основного упражнения:** нет 1ПМ → она задаёт 1ПМ. Упражнение заменено (или в плане не было 1ПМ), а у сделанного 1ПМ уже есть → вес подбирался на глаз, поэтому 1ПМ только повышается до показанного, но не понижается. Решает `OneRepMax.afterSession`.
- **Правка и удаление сохранённой тренировки** (018, `isEditable` в домене). Можно: тренировку текущего блока активной программы, пока у блока нет итога; свободную — не раньше начала текущего блока (без программы — за 28 дней). Иначе 409 `workout_locked`. Правка меняет только вес, повторения и заметку и пересчитывает исход; тренировка, задавшая 1ПМ (`firstSession` и точка истории с её `workoutId`), задаёт его заново — точка обновляется, текущий 1ПМ меняется, только если это последнее изменение. Удаление возвращает 1ПМ к прошлой точке; место в текущей неделе снова открыто, в закрытой — пропуск.
- **Пустой вес — не ноль** (061). `needsWeight(exercise)` в core: штанга, гантели, гиря, блок, тренажёр, блины и нет `bodyweightLoaded`. Тетрадь не отмечает подход без веса у такого упражнения и у подтягиваний/брусьев (там ответ «Без веса» = явный 0) и подход без повторений: открывает лист и просит. Сервер такие подходы принимает (очередь старого клиента), но подход `needsWeight` с весом 0 не задаёт и не меняет 1ПМ, вес слота и рекорд (`WorkoutLog.weighted`). Тренировка без рабочего подхода с повторениями ≥ 1 — 400 `empty_workout`. После записи, правки и удаления кэш обновляется в одном месте: `refreshAfterWorkoutChange` (entities/workout).
- **Сухое и готовое в «Словами»** (065). Пара «сухой ↔ готовый» — данные: `foods.form` (`dry` / `cooked`) и `foods.counterpart_id` (ставит сид, `SEED_FORM_PAIRS`), не догадка по названию. Продукт с парой по умолчанию готовый; сухой — если в фразе «сухой», «сырой», «крупа» (и kk / en), `splitDryWords` в core. Падежи («риса», «творога») — `nominativeReadings` в core: ищется и как сказано, и по именительному, выигрывает точное имя. Строка ответа `POST /me/nutrition/parse` несёт `form` и `alternative` (другая форма с КБЖУ на 100 г): касание в списке меняет продукт без запроса. «Идея под остаток» не предлагает то, что есть в дневнике за день (и другую форму того же продукта).
- **Аккаунт** (064). Пароль и удаление спрашивают текущий пароль и считаются лимитом входа (060); неверный — 400 `wrong_password`, не 401. «Ссылка для нового пароля» (`password_reset_tokens`): токен показывается один раз, хранится только SHA-256, 24 часа, новая отменяет прежнюю, `POST /auth/reset` отзывает все refresh-токены. Маршруты с `@Roles` сверяют роль с базой (`ROLE_LOOKUP`), а не с токеном. Последний администратор не теряет роль и не удаляется: 409 `last_admin`. Удаление аккаунта — каскад по внешним ключам на `users` плюс счётчики ИИ и неудачные входы по имени; новая таблица с `user_id` / `owner_id` обязана иметь `ON DELETE CASCADE` (e2e проходит по всем таким таблицам).
- **Светофор восстановления** (`green/orange/red`) пока только сохраняется в `workouts.readiness` и план НЕ меняет.
- **История 1ПМ** — `one_rep_max_history`. Каждое изменение идёт через `OneRepMaxRepository.upsert` с источником (`initial` — старт программы, `manual` — ввод вручную, `workout` — после тренировки). `one_rep_maxes` хранит текущее значение. Исход по упражнению — `workout_exercise_results`. Задним числом из `set_logs` ничего не пересчитывать.
- **Прогресс** читается через порт `ProgressReader` (`/me/progress/*`, `GET /me/body-metrics`, `GET /me/workouts` с курсором). Агрегации — на сервере или в core (`changeOver` — изменение за 30 дней), не в компонентах: те же числа нужны Flutter.
- Пороги и коэффициенты — в `DEFAULT_*_SETTINGS` в core. Менять их только по ТЗ. Коэффициенты упражнений (`repTolerance`) и правила программ правит владелец в админке (`/admin`); сид их больше не перезаписывает.
- Справочники мышц, движений, оборудования — `packages/core/src/catalog.ts` (ключи; подписи — `catalog.*` в i18n веба). Проверка правил прогрессии — `validateRule` в core, её вызывают и редактор, и API.

## Код

- API — ESM: относительные импорты с расширением `.js`. NestJS 12 только ESM.
- ORM — **Drizzle**, не Prisma (бинарный движок Prisma недоступен в части окружений). Схема — `apps/api/src/shared/db/schema.ts`, `casing: 'snake_case'`. Применённые миграции не редактировать — только генерировать новые.
- DTO — классы с `class-validator` + `@ApiProperty`; ответы тоже описывать DTO, иначе клиенты будут без типов. `operationId` = имя метода контроллера, поэтому имена методов должны быть понятными (`getToday`, `logWorkout`).
- `apps/web/src/shared/api/generated` — сгенерированный код, руками не править. Запросы идут через `shared/api/http.ts` (токен, refresh, язык). Токены хранит `entities/session`, к клиенту она подключается через `bindAuth` в `app/main.tsx`.
- Ошибки API — коды-строки (`email_taken`, `not_the_current_session`). Ошибки форм — `400 { message, details: [{ path, code }] }`, путь — до поля (`sessions.1.exercises.0.rules.strength.weeks.0.reps`); веб показывает их у поля (`fieldErrorsOf`, `fieldErrors.*` в i18n). В API это доменные ошибки (см. выше), на вебе они переводятся в `shared/lib/errors.ts` + `errors.*` в i18n.
- Проверка полей DTO (class-validator) даёт 400 `{ message: 'validation_failed', fields: [{ field, rule, min?, max? }] }` (`shared/http/validation.ts`), без английских фраз; веб переводит и показывает у поля (`shared/lib/validation.ts`, ключи `validation.*`). Имена в DTO — с `@Trim()`. Длина тренировки — одна функция `estimateDuration` (план дня и `programSessionMinutes` для карточки программы).
- Компонентные тесты веба — vitest + Testing Library + jsdom: `*.test.tsx` рядом с компонентом, setup — `apps/web/src/app/test-setup.ts` (русские строки). Входят в `pnpm test`.
- Форматирование — Prettier (`pnpm format`).

## Языки

- Три языка: `ru` (основной), `kk`, `en`. Каждая строка интерфейса добавляется во все три файла `apps/web/src/shared/i18n/*.ts`; тип берётся из `ru.ts`, поэтому пропуск ключа — ошибка компиляции.
- Казахский — черновой, помечать новые строки для вычитки.
- Казахские даты — свои таблицы в `shared/lib/format.ts` (`formatDay`, `formatMonth`, `formatWeekday`, `formatDateTime`), без `Intl`: у браузера нет названий месяцев для `kk`. Дату пишут только через них. Строка `kk`, равная русской, должна быть в списке исключений теста `shared/i18n/kk-untranslated.test.ts`. Русский вшит в сборку, `kk` и `en` грузятся отдельными файлами (`i18nReady`); страницы — по маршруту (`lazyRouteComponent` в `app/router.tsx`).
- Контент в БД (упражнения, программы, тренировки) — в таблицах `*_translations`. Если перевода нет, показывается русский (`pickTranslation`).

## Дизайн

Исходники — `docs/design` (токены, эталон `reference/components.tsx`, лого, макеты `screens/*.png`). Если макет и токен расходятся, прав токен.

- **Токены — только из `@athletic/tokens`.** Исходник — `packages/tokens/src/{base,light,dark}.json`. Сборка даёт `tokens.css` (переменные, темы через `[data-theme]`), `typography.css` (`.display`, `.title`, `.heading`, `.body`, `.body-sm`, `.label`, `.caption`, `.numeral-xl/lg/md`), `tailwind.css` (`bg-surface`, `text-ink-muted`, `rounded-xl`, `shadow-md`… меняются с темой), `tokens.js` (значения для JS: `tokens.color.dark.bg`), `athletic_tokens.dart`. Стандартной палитры Tailwind нет.
- **Никаких ручных цветов** в `apps/web/src`: hex, `rgb()`, `hsl()`, `bg-[#…]` и старые токены ловит `pnpm check:design` (в CI). Исключение — комментарий `design-exception: причина` на строке или над ней (сейчас только блик ламп светофора).
- **Новый токен:** добавить в `packages/tokens/src` (цвет — и в `light.json`, и в `dark.json`), в копии `docs/design/tokens` и в `docs/design/reference/tokens.css` (снапшот-тест сверяет с ним). Для цвета текста — ещё пары в `packages/tokens/lib/contrast.mjs`. Затем `pnpm --filter @athletic/tokens build && pnpm --filter @athletic/tokens test`: тест контраста (WCAG 4.5 для текста, 3.0 для меток) падает при недоборе. Утилита Tailwind появляется сама.
- **Компоненты.** Примитивы — `shared/ui`: Button, IconButton, TextField, Stepper, SegmentedControl, Card (`flat` / `raised` / `glass`), Badge, StatNumber, Select, Sheet, Menu, toast. Варианты — через CVA, поведение и доступность — Radix, классы склеивает `cn`. Доменные — по слоям: `CycleWave` (widgets), `OneRepMaxGauge` и `MuscleMap` (entities; пути схемы — `pnpm --filter @athletic/web muscle-map` из `docs/design/muscle-map`), `SetRow` и `ReadinessLights` (features), `BottomNav` (app-shell). Новый компонент — с историей `*.stories.tsx` во всех вариантах; a11y в Storybook без serious/critical.
- **Цвет несёт смысл.** Фазы — `phase-accumulation`, `phase-intensification`, `phase-realization`, `phase-deload`. Фазу недели считает только core (`cycleOutline`), веб берёт её из API (`cycle` в `TodayDto` и `ProgramDetailDto`). Светофор — `ready-good/mid/low`. `accent` — главный акцент экрана; `shadow-glow` — только у кнопки «Готово». Мелкий текст в цвете фазы не проходит 4.5:1, поэтому цвет — на точке или стрелке, текст — `ink`.
- **Темы:** светлая, тёмная, системная (по умолчанию). `data-theme` на `<html>` ставит инлайн-скрипт в `index.html` до отрисовки, дальше — `shared/lib/theme.ts`. Вариант `dark:` в Tailwind привязан к `data-theme`. Проверять обе темы.
- **Шрифты:** Onest — текст, Unbounded — цифры (`numeral-*`, `font-numeral`); оба с казахской кириллицей. Веса — через `formatKg(value, locale)`: запятая в ru/kk.
- **Лого** — `public/brand`, не перекрашивать: знак 28px в шапке, вордмарк 20px на входе, `-inverse` в тёмной теме (`<Logo />`).
- Mobile-first, проверять на 360–430px (макеты — 390): телефон в одной руке. Цели нажатия от 40px, диск подхода и главная кнопка — 48–56px. Колонка до 640px; на мобиле снизу — стеклянная `BottomNav`, над ней стеклянная панель действия (`bottom-(--nav-h)`).
- Фокус — кольцо 2px `focus` с отступом 2px (глобально, `:focus-visible`). Всё проходится Tab, переключатели — стрелками.
- Анимация — только там, где она что-то сообщает (шкала 1ПМ, пружина диска, пульс текущей недели); длительности — `--duration-*`. При `prefers-reduced-motion` сразу показывается итог.
- Не использовать: КАПС-надписи над заголовками, моноширинные подписи, «→» в кнопках, одинаковые карточки на всё подряд, эмодзи и другие наборы иконок (только lucide, stroke 2.2–2.4).

## Работа по ТЗ

1. Прочитать `docs/tasks/NNN-*.md` целиком. Если ТЗ противоречит правилам выше — остановиться и спросить, не угадывать.
2. Сначала core (если меняются расчёты) с тестами, потом API + `pnpm api:client`, потом веб.
3. Пройти все критерии приёмки из ТЗ. `pnpm lint && pnpm build && pnpm test` — зелёные.
4. В конце ТЗ заполнить раздел «Результат»: что сделано, что отклонено от ТЗ и почему, что осталось.
