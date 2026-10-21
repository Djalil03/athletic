# Athletic — памятка для агента

Приложение для силовых тренировок с периодизацией (циклы, волны повторений, разгрузки), журналом подходов и простым КБЖУ. Сначала веб, потом мобилка на Flutter на том же API. Автор методики — владелец проекта (стритлифтинг, армрестлинг, объёмные и лифтерские программы).

План продукта и решения — в документе «Athletic — план реализации» (claude.ai). Задачи приходят в виде ТЗ в `docs/tasks/`.

## Структура

```
apps/api      NestJS 12 (ESM) + Drizzle ORM + PostgreSQL 16, Swagger → openapi.json. DDD, см. ниже
apps/web      React 19 + Vite 7 + Tailwind 4 + TanStack Router/Query + i18next. Feature-Sliced Design
packages/core чистые функции расчётов, без зависимостей; общий для API, веба и Flutter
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
  http/       AuthGuard, @Public / @Roles / @CurrentUser, RequestLocale, DomainErrorFilter
  db/         Drizzle-клиент, schema.ts (один файл на все таблицы), migrate, seed
  config/     переменные окружения
app.ts        корневой модуль; порядок модулей = порядок путей в openapi.json
```

Правила (для `domain/` и `application/` их проверяет `no-restricted-imports` в ESLint):

- `domain/` — чистый TypeScript: только `@athletic/core` и `shared/kernel`. Никаких `@nestjs/*`, `drizzle-orm`, `express`, DTO и других слоёв. Бизнес-правила живут здесь: `UserProgram` (позиция в цикле, `advance`), `SessionPlan` (план из core), `WorkoutLog` (проверка записи, итоги), `OneRepMax` (задать / повысить / оставить / понизить). Unit-тесты домена — рядом, без БД и Nest.
- `application/` зависит от портов домена, а не от Drizzle. Реализации подставляются через DI-токены в `<module>.module.ts`. Транзакции в training — через `TrainingUnitOfWork.transaction()`.
- Контроллеры тонкие: DTO → use case → маппер в ответный DTO. Запросов к БД в контроллерах нет.
- Модули общаются через публичный `index.ts` и порты, не через чужие таблицы: `training` читает каталог через порт `CatalogReader`, его реализует `CatalogReaderService` из `catalog`.
- Доменные ошибки — классы с `code` и `kind` (`invalid` → 400, `notFound` → 404, `conflict` → 409, `unauthorized` → 401). `DomainErrorFilter` отдаёт их с тем же телом, что отдавал бы Nest.
- Новый модуль подключается в `app.ts` с оглядкой на порядок: от него зависят `openapi.json` и сгенерированные клиенты.

### Веб — Feature-Sliced Design (`apps/web/src`)

```
app/        точка входа, провайдеры, роутер, глобальные стили, привязка сессии к API-клиенту
pages/      auth, today, programs, start-program, admin-exercises, admin-programs
widgets/    app-shell, admin-shell, cycle-strip, exercise-card, workout-result,
            program-editor (переиспользуемый редактор шаблона: админка, потом конструктор)
features/   auth, select-language, start-program, rate-readiness, log-set, swap-exercise, log-workout
entities/   session (пользователь и токены), cycle (фазы и цвета), readiness, workout (ввод подходов),
            program (карточка + модель черновика для редактора), exercise (форма, справочники, имена)
shared/     api (http.ts + generated), ui (в т.ч. TranslatedField, ChipSelect, Tabs, toast,
            UnsavedChangesGuard), lib (kg, errorText, FieldErrors, LocalizedText), i18n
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
pnpm dev              # API :3000 (+ /api/docs) и веб :5173 (прокси /api)
pnpm lint && pnpm build && pnpm test   # обязательно перед тем, как считать задачу сделанной
pnpm --filter @athletic/api user:role <email> admin   # назначить админа (действует после refresh токена)
pnpm api:client       # после ЛЮБОГО изменения API: openapi.json + клиент для веба
pnpm --filter @athletic/api db:generate   # после изменения schema.ts → новая миграция
```

`apps/api/.env` создаётся из `.env.example`. E2E-тесты API требуют мигрированную и засиженную БД.

## Правила домена (не нарушать)

- **Веса считает только сервер.** Клиент показывает план из `GET /me/today` и отправляет факт в `POST /me/workouts`. Сервер пересчитывает план сам и сверяет `sessionId`.
- **Шаблон и экземпляр раздельно:** `programs → program_sessions → session_exercises` (шаблон), `user_programs` (у пользователя: вариант, блок, неделя, следующая тренировка, выбранные упражнения).
- **Правила прогрессии** — JSON в `session_exercises.rules` по ключу варианта (`strength`, `volume`). Типы и логика — `packages/core/src/progression.ts`: `repWave`, `blockStep`, `straight`, `percentWeeks`. Новый тип добавляется сначала в core с тестами.
- **1ПМ** — оценка: среднее Эпли, Бжицки и Ломбарди (`core/strength.ts`). Проходки не нужны.
- **Рабочий вес** = 1ПМ × %(повторения + запас) × `intensity` правила × `repTolerance` упражнения (для 6+ повторений). Запас: +1 при 3 подходах, +2 при 5+. Округление до 1,25 кг.
- **Турник и брусья** (`bodyweightLoaded`): 1ПМ и расчёт — от веса тела + отягощение; пользователю показывается только отягощение.
- **После тренировки:** всё выполнено → 1ПМ +2%; недобор до 2 повторений → без изменений; больше → 1ПМ по факту; разгрузка 1ПМ не меняет. Нет 1ПМ или упражнение заменено → первая тренировка задаёт 1ПМ.
- **Светофор восстановления** (`green/orange/red`) пока только сохраняется в `workouts.readiness` и план НЕ меняет.
- Пороги и коэффициенты — в `DEFAULT_*_SETTINGS` в core. Менять их только по ТЗ. Коэффициенты упражнений (`repTolerance`) и правила программ правит владелец в админке (`/admin`); сид их больше не перезаписывает.
- Справочники мышц, движений, оборудования — `packages/core/src/catalog.ts` (ключи; подписи — `catalog.*` в i18n веба). Проверка правил прогрессии — `validateRule` в core, её вызывают и редактор, и API.

## Код

- API — ESM: относительные импорты с расширением `.js`. NestJS 12 только ESM.
- ORM — **Drizzle**, не Prisma (бинарный движок Prisma недоступен в части окружений). Схема — `apps/api/src/shared/db/schema.ts`, `casing: 'snake_case'`. Применённые миграции не редактировать — только генерировать новые.
- DTO — классы с `class-validator` + `@ApiProperty`; ответы тоже описывать DTO, иначе клиенты будут без типов. `operationId` = имя метода контроллера, поэтому имена методов должны быть понятными (`getToday`, `logWorkout`).
- `apps/web/src/shared/api/generated` — сгенерированный код, руками не править. Запросы идут через `shared/api/http.ts` (токен, refresh, язык). Токены хранит `entities/session`, к клиенту она подключается через `bindAuth` в `app/main.tsx`.
- Ошибки API — коды-строки (`email_taken`, `not_the_current_session`). Ошибки форм — `400 { message, details: [{ path, code }] }`, путь — до поля (`sessions.1.exercises.0.rules.strength.weeks.0.reps`); веб показывает их у поля (`fieldErrorsOf`, `fieldErrors.*` в i18n). В API это доменные ошибки (см. выше), на вебе они переводятся в `shared/lib/errors.ts` + `errors.*` в i18n.
- Форматирование — Prettier (`pnpm format`).

## Языки

- Три языка: `ru` (основной), `kk`, `en`. Каждая строка интерфейса добавляется во все три файла `apps/web/src/shared/i18n/*.ts`; тип берётся из `ru.ts`, поэтому пропуск ключа — ошибка компиляции.
- Казахский — черновой, помечать новые строки для вычитки.
- Контент в БД (упражнения, программы, тренировки) — в таблицах `*_translations`. Если перевода нет, показывается русский (`pickTranslation`).

## Дизайн

- Визуальный язык — пол зала и соревновательные блины. Токены — `apps/web/src/app/styles.css` (`@theme`).
- Цвет несёт смысл, не украшает: синий — накопление, жёлтый — интенсификация, красный — реализация, зелёный — разгрузка (цвета блинов IWF). Светофор — зелёный, оранжевый, красный.
- Шрифты: Unbounded — цифры и заголовки (класс `.numeral` для весов), Onest — текст. Оба с казахской кириллицей.
- Mobile-first, проверять на ширине 400px: в зале телефон в одной руке. Крупные цели нажатия, вес читается с вытянутой руки.
- Анимация — только там, где она что-то сообщает (результат тренировки, смена фазы). Учитывать `prefers-reduced-motion`.
- Не использовать: КАПС-надписи над заголовками, моноширинные подписи, «→» в кнопках, одинаковые карточки на всё подряд.

## Работа по ТЗ

1. Прочитать `docs/tasks/NNN-*.md` целиком. Если ТЗ противоречит правилам выше — остановиться и спросить, не угадывать.
2. Сначала core (если меняются расчёты) с тестами, потом API + `pnpm api:client`, потом веб.
3. Пройти все критерии приёмки из ТЗ. `pnpm lint && pnpm build && pnpm test` — зелёные.
4. В конце ТЗ заполнить раздел «Результат»: что сделано, что отклонено от ТЗ и почему, что осталось.
