# 023 — Каталог: модель упражнения и поиск в БД

**Статус:** сделано
**Связано:** SPEC [`docs/specs/exercise-catalog.md`](../specs/exercise-catalog.md), разделы 4 и 6 (S1); дальше — 024–030

## Зачем

Подготовить таблицы и словари под ~900 упражнений: категории, картинки, синонимы, статус перевода, быстрый поиск с опечатками. Без импорта и интерфейса.

## Объём

**Входит:** миграция, словари core, валидация, индексы поиска.

**Не входит (не делать):** импорт (024), API поиска (025), веб.

## Требования

### Core (`catalog.ts`)

- `EXERCISE_CATEGORIES = ['strength','powerlifting','olympic','strongman','plyometrics','stretching','cardio']`, `STRENGTH_CATEGORIES` — первые четыре (по умолчанию в поиске).
- `EXERCISE_LEVELS = ['beginner','intermediate','expert']`, `MECHANICS = ['compound','isolation']`, `FORCES = ['push','pull','static']`.
- `MUSCLES` += `abductors`, `neck`; `EQUIPMENT` += `ez-bar`, `medicine-ball`, `exercise-ball`, `foam-roll`, `body-only`, `other`.
- `MUSCLE_GROUPS` — группы для фильтра: грудь, спина, плечи, руки, предплечья, кор, ноги → ключи мышц.
- Подписи новых ключей — в i18n (`catalog.*`) на трёх языках.

### Данные (БД)

- `exercises`: `category` (enum, not null, по умолчанию `strength`), `level` (null), `mechanic` (null), `force` (null), `images text[]` (default `{}`), `source` (`athletic` | `free-exercise-db` | `user`), `source_ref text null` (уникальный, когда не null), `hidden boolean default false` (скрыть из поиска вместо удаления, SPEC 10).
- `exercise_translations`: `aliases text[] default '{}'`, `status` (`machine` | `reviewed`, по умолчанию `reviewed` — наши 20 уже вычитаны).
- `users.gym_equipment text[] null` — «Что есть в моём зале».
- Поиск: расширение `pg_trgm`; GIN-индекс триграмм по `lower(name)` и по `lower(array_to_string(aliases, ' '))` в `exercise_translations`.
- Удаление упражнения, у которого есть `set_logs`, запрещено на уровне API (`exercise_in_use` — как в 002), админка предлагает «Скрыть».

## Критерии приёмки

- [x] Миграция применяется на текущей dev-базе, наши 20 упражнений получают `category = strength`, `source = athletic`, переводы — `reviewed`
- [x] `EXPLAIN` запроса поиска по триграммам использует GIN-индекс (план — в «Результат»)
- [x] Валидация админ-API принимает новые поля и ключи словарей, отклоняет неизвестные
- [x] Новые ключи словарей подписаны на трёх языках
- [x] `pnpm api:client`, `pnpm lint && pnpm build && pnpm test` зелёные

## Открытые вопросы

- Нет.

## Результат

**Сделано:**

- **Core, `catalog.ts`:**
  - новые словари: `EXERCISE_CATEGORIES`, `STRENGTH_CATEGORIES` (первые четыре), `EXERCISE_LEVELS`, `MECHANICS`, `FORCES`;
  - тоже новые, для 024–028: `EXERCISE_SOURCES` и `TRANSLATION_STATUSES`; `ALWAYS_AVAILABLE` (`body-only` — для «Моего зала» в 025);
  - `MUSCLES` дополнены `abductors`, `neck`; `EQUIPMENT` — `ez-bar`, `medicine-ball`, `exercise-ball`, `foam-roll`, `body-only`, `other`;
  - `MUSCLE_GROUPS`: грудь, спина, плечи, руки, предплечья, кор, ноги. Тест `catalog.test` проверяет, что каждая мышца ровно в одной группе.
- **Миграция `0009_catalog_model`:**
  - `exercises`: `category` (not null, по умолчанию `strength`), `level`, `mechanic`, `force`, `images text[]`, `source` (`athletic` / `free-exercise-db` / `user`), `source_ref` (уникальный), `hidden`;
  - `exercise_translations`: `aliases text[]`, `status` (`machine` / `reviewed`, по умолчанию `reviewed`);
  - `users.gym_equipment text[] null`;
  - расширение `pg_trgm` и два GIN-индекса `gin_trgm_ops`: по названию и по синонимам;
  - упражнения с `owner_id` получают `source = user`.
    На dev-базе все 22 упражнения — `strength` / `athletic`, все 46 переводов — `reviewed`.
- **Админ-API (`/admin/exercises`):**
  - принимает `category`, `level`, `mechanic`, `force`, `images`, `hidden`, а у перевода — `aliases` и `status`;
  - отдаёт ещё и `source`, `sourceRef`;
  - неизвестные значения — 400 `unknown_value` у поля (`category`, `level`, `mechanic`, `force`, `status.<locale>`); путь картинки не по шаблону `exercises/<slug>/<n>.webp` — `invalid_value`;
  - синонимы обрезаются, без пустых и повторов.
- **Удаление:** как в 002, упражнение с подходами в истории удалить нельзя (`exercise_in_use`). В админке под сообщением появилась кнопка «Скрыть», а в форме — переключатель «Скрыть из поиска». Скрытые не попадают в поиск тетради (`listVisible`).
- **Форма упражнения в админке:** списки «Категория», «Уровень», «Механика», «Усилие» («Не указано» для пустых).
- **Подписи на трёх языках** (`catalog.muscle/equipment/muscleGroup/category/level/mechanic/force`, `exerciseForm.*`), казахские помечены `// вычитка`.
- **Тест:** e2e `admin-catalog`, «keeps the catalogue fields…»: новые поля сохраняются; форма без них их не сбрасывает; неизвестные ключи отклоняются.
- **Попутно:** в `core/overrides.test.ts` исправлен тип в одном вызове. Ошибка была давней, `tsc` по тестам на ней падал, сборку она не ломала.

**План поиска** (`EXPLAIN`):

- На текущих 46 строках планировщик выбирает seq scan.
- С `enable_seqscan = off` видно, что оба индекса подходят. После импорта (024), на 2652 строках переводов, планировщик выбирает оба индекса сам: 0,7 мс.

```
Bitmap Heap Scan on exercise_translations
  Recheck Cond: ((translate(lower(name), 'ё', 'е') % 'подтягиваня') OR (exercise_search_text(aliases) % 'подтягиваня'))
  ->  BitmapOr
        ->  Bitmap Index Scan on exercise_translations_name_trgm
              Index Cond: (translate(lower(name), 'ё', 'е') % 'подтягиваня')
        ->  Bitmap Index Scan on exercise_translations_aliases_trgm
              Index Cond: (exercise_search_text(aliases) % 'подтягиваня')
```

**Отклонения:**

- **Индексы — по `exercise_search_text(...)`, а не по `lower(name)` и `lower(array_to_string(aliases, ' '))`:**
  - `array_to_string` в Postgres только STABLE, а индекс по выражению требует IMMUTABLE. Поэтому в миграции есть две IMMUTABLE-функции `exercise_search_text(text)` и `exercise_search_text(text[])`;
  - они сразу приводят «ё» к «е», как просит 025;
  - запросы 025 должны использовать эти же функции.
- **Новые поля в админ-API необязательны.** Если поле не прислано, при замене остаётся прежнее значение, при создании берётся значение по умолчанию. Иначе форма 002 при сохранении стёрла бы картинки и синонимы импортированных упражнений. Форма админки картинки и синонимы не отправляет; синонимы правятся в 029.

**Осталось:** импорт (024), поиск (025).
