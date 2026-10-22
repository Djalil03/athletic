# 023 — Каталог: модель упражнения и поиск в БД

**Статус:** готово к работе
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

- [ ] Миграция применяется на текущей dev-базе, наши 20 упражнений получают `category = strength`, `source = athletic`, переводы — `reviewed`
- [ ] `EXPLAIN` запроса поиска по триграммам использует GIN-индекс (план — в «Результат»)
- [ ] Валидация админ-API принимает новые поля и ключи словарей, отклоняет неизвестные
- [ ] Новые ключи словарей подписаны на трёх языках
- [ ] `pnpm api:client`, `pnpm lint && pnpm build && pnpm test` зелёные

## Открытые вопросы

- Нет.

## Результат

_Заполняет агент после выполнения: что сделано, отклонения от ТЗ и почему, что осталось._
