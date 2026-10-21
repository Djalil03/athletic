# 014 — Core: неделя, личная версия программы, изменения тренировки

**Статус:** готово к работе
**Связано:** SPEC [`docs/specs/notebook.md`](../specs/notebook.md), разделы 4 (N1–N4, T2, T4, P1–P3) и 6; дальше — 015–018

## Зачем

Вся новая логика тетради — чистые функции в `packages/core`, общие для API, веба и будущего Flutter. Только core и тесты, без БД, API и веба.

## Объём

**Входит:** статус недели, личная версия программы (правки поверх шаблона), список изменений тренировки для «Запомнить в программе?», «в прошлый раз», отдых.

**Не входит (не делать):** хранение, API, интерфейс.

## Требования

### Неделя — `week.ts`

- `weekStatus({ sessions, done, skipped, firstWorkoutOn, today, stalledAfterDays = 10 })` → `{ items: [{ sessionId, status: 'done' | 'skipped' | 'todo' }], next: sessionId | null, complete: boolean, stalled: boolean }`.
  - Порядок `items` = порядок шаблона. `next` — первая `todo`. `complete` — нет `todo`. `stalled` — `today − firstWorkoutOn ≥ stalledAfterDays` и не `complete`.
- `DEFAULT_WEEK_SETTINGS = { stalledAfterDays: 10 }`.

### Личная версия — `overrides.ts`

- Тип:
  ```ts
  interface ProgramOverrides {
    slots: Record<SlotId, { exerciseId?: Id; sets?: number; hidden?: true; position?: number }>;
    added: { id: Id; sessionId: Id; exerciseId: Id; sets: number; position: number }[];
  }
  ```
- `applyOverrides(session, overrides)` → эффективный список слотов тренировки: заменённые упражнения, изменённое число подходов (в правиле слота: `rule.sets`), скрытые убраны, личные слоты добавлены (`role: 'accessory'`, правило `{ type: 'free', sets }` — без процентов), порядок по `position`. Правки к слотам, которых нет в шаблоне, игнорируются.
- `validateOverrides(overrides, template)` — формат ошибок как `validateRule`: подходы 1–10, `exerciseId` не пустой, `position` ≥ 0, `added.sessionId` есть в шаблоне.
- Новый тип правила `free` в `progression.ts`: `planExercise` для него даёт подходы без веса (`prescribedLoad: null`).

### Изменения тренировки — `workout-diff.ts`

- `diffWorkout(effectiveSlots, logged)` → список изменений, которые можно запомнить:
  `{ kind: 'replace', slotId, exerciseId } | { kind: 'hide', slotId } | { kind: 'add', sessionId, exerciseId, sets } | { kind: 'reorder', order: (slotId | addedId)[] } | { kind: 'sets', slotId, sets }`.
  Вес и повторения не дают изменений. Добавленный подход к слоту = `sets`.
- `mergeOverrides(overrides, changes)` → новая личная версия; повторное применение того же изменения не меняет результат.
- `resetOverrides(overrides, slotIds?)` → без указанных правок (все, если не указаны).

### Факты итога — правка `collectReviewFacts`

- В факты идут только плановые подходы слота (первые `rule.sets`); лишние подходы — нет (T2).
- Тренировка, где упражнение основное и которая пропущена, — «не записана»; тренировки, где оно не основное, в `sessionsPlanned` не входят (N4).

### «В прошлый раз» и отдых

- `lastTime(history, setIndex)` → подход с тем же номером из последней тренировки с этим упражнением, иначе её последний подход, иначе `null`. `history` — подходы последней тренировки упражнения.
- `restToStore(seconds)` → `seconds`, если 15–900, иначе `null`.

## Критерии приёмки

- [ ] `weekStatus`: B и A сделаны, «ноги» пропущены → `next` = арм 1; все сделаны или пропущены → `complete`; 10 дней → `stalled`, 9 — нет
- [ ] `applyOverrides`: замена, 4 подхода вместо 3, скрытие, личный слот, порядок — тест на каждое и на все вместе; правка к удалённому автором слоту игнорируется
- [ ] `diffWorkout` → `mergeOverrides` → `applyOverrides` для тренировки «брусья заменены, +1 подход к икрам, гриппер убран, добавлены отжимания» даёт ровно эту тренировку
- [ ] `collectReviewFacts`: 4 подхода при плане 3 — в фактах 3; пропуск армовой не меняет факты турника; пропуск A — турник «записано 3 из 4»
- [ ] `lastTime`, `restToStore` — тесты на границы (14, 15, 900, 901)
- [ ] `pnpm lint && pnpm build && pnpm test` зелёные

## Открытые вопросы

- Нет.

## Результат

_Заполняет агент после выполнения: что сделано, отклонения от ТЗ и почему, что осталось._
