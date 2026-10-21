# 014 — Core: неделя, личная версия программы, изменения тренировки

**Статус:** сделано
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

- [x] `weekStatus`: B и A сделаны, «ноги» пропущены → `next` = арм 1; все сделаны или пропущены → `complete`; 10 дней → `stalled`, 9 — нет
- [x] `applyOverrides`: замена, 4 подхода вместо 3, скрытие, личный слот, порядок — тест на каждое и на все вместе; правка к удалённому автором слоту игнорируется
- [x] `diffWorkout` → `mergeOverrides` → `applyOverrides` для тренировки «брусья заменены, +1 подход к икрам, гриппер убран, добавлены отжимания» даёт ровно эту тренировку
- [x] `collectReviewFacts`: 4 подхода при плане 3 — в фактах 3; пропуск армовой не меняет факты турника; пропуск A — турник «записано 3 из 4»
- [x] `lastTime`, `restToStore` — тесты на границы (14, 15, 900, 901)
- [x] `pnpm lint && pnpm build && pnpm test` зелёные

## Открытые вопросы

- Нет.

## Результат

**Сделано** (только `packages/core`, без БД, API и веба):

- **`week.ts`** — `weekStatus` и `DEFAULT_WEEK_SETTINGS = { stalledAfterDays: 10 }`. Записанная тренировка считается сделанной, даже если её отметили пропуском.
- **`overrides.ts`** — личная версия:
  - типы `ProgramOverrides`, `SlotOverride`, `AddedSlot`, `emptyOverrides()`;
  - `applyOverrides(session, overrides)` → эффективные слоты: замена, подходы во всех правилах слота, скрытие, личные слоты (`accessory`, правило `{ type: 'free', sets }`), порядок по `position`. Правки к слотам, которых нет в шаблоне, игнорируются;
  - `effectiveRule(slot, variant)` — правило слота в варианте (у личного — `free`);
  - `validateOverrides` — ошибки `path:code`, как у `validateRule`: подходы 1–10 (`OVERRIDE_LIMITS`), непустое упражнение, `position` — целое ≥ 0, `added.sessionId` из шаблона, без повторов `id`.
- **`FreeRule`** в `progression.ts`; `planExercise` для него даёт `{ sets, repsMin: null, repsMax: null, deload: false, load: null }`.
- **`workout-diff.ts`** — `diffWorkout`, `mergeOverrides`, `resetOverrides`. Повторный `mergeOverrides` тех же изменений даёт тот же результат, вход не меняется.
- **`collectReviewFacts`**:
  - считаются только первые `planned.sets` подходов (T2);
  - у `ReviewSession` новое поле `role` (по умолчанию `main`): сессии, где упражнение не основное, в факты не идут (N4);
  - пропуск — `logged: null`, то есть «не записано».
- **`notebook.ts`** — `lastTime(history, setIndex)`, `restToStore(seconds)`, `DEFAULT_REST_SETTINGS = { minSeconds: 15, maxSeconds: 900 }`.
- Тесты: `week.test.ts` (5), `overrides.test.ts` (18), `notebook.test.ts` (5), в `wave-review.test.ts` +3. Core: 95 тестов.

**Проверено:** все критерии — тестами. `pnpm lint && pnpm build && pnpm test` зелёные: core 95, api 70, web 18, tokens 7.

**Отклонения:**

- **`free` не входит в `ProgressionRule`.** `ProgressionRule` по-прежнему означает правило шаблона: его проверяют `validateRule` и админка, и у него всегда есть вес (`topWeek`, `previousBlockLoad`, волна). `free` — отдельный тип `FreeRule`, правило слота — `SlotRule = ProgressionRule | FreeRule`. У `planExercise` перегрузка: для правила шаблона результат прежний, с весом; для `SlotRule` — `PlannedExercise | FreePlan`. Так шаблон не может получить `free`, а прежние вызовы не ловят `null` у веса.
- **`diffWorkout(session, logged, newId)` вместо `diffWorkout(effectiveSlots, logged)`:**
  - на вход идёт план этой тренировки: `{ id, slots: [{ id, source, exerciseId, sets, deload }] }`, где `sets` — сколько подходов прописано на этой неделе. Тогда другое число подходов на разгрузке не считается изменением;
  - `newId(loggedIndex)` даёт id добавленному упражнению. Id одинаковый для одной тренировки: список изменений можно показать, а потом запомнить выбранные (017).
- **У `add` есть `id` и `position`, у `reorder` — `newIds`.** Порядок включает и упражнения, добавленные в этот раз. `newIds` говорит, какие из них новые: если запомнили порядок, но не добавление, правка к несуществующему слоту не появится.
- **`lastTime` обобщённый** (`lastTime<T>(history, setIndex)`): подходит и для `{ load, reps }`, и для `{ load, reps, restSeconds }`.
- **Отдых** — в `DEFAULT_REST_SETTINGS`, а не числами в функции (по правилу «пороги — в `DEFAULT_*_SETTINGS`»).

**Осталось:** хранение, API и интерфейс — 015–022.
