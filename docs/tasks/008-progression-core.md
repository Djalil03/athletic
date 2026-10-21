# 008 — Core: методы прогрессии и итог волны

**Статус:** сделано
**Связано:** SPEC [`docs/specs/progression-wave-review.md`](../specs/progression-wave-review.md), разделы 5 (R1, R5–R8, R11) и 8; дальше — [009](009-progression-in-block.md), [010](010-wave-review-api.md)

## Зачем

Вся логика «Итога волны» — чистые функции в `packages/core`, чтобы API, веб и потом Flutter считали одинаково. Эта задача — только core с тестами, без API и интерфейса.

## Объём

**Входит:** типы методов прогрессии, сбор фактов, рекомендация, применение прибавки, вес прошлого блока, подсказка снижения, валидация.

**Не входит (не делать):** БД, API, веб. Удаление старых функций (`nextOneRepMax`, `completeBump`) — их перестанет вызывать API в 009; здесь только пометить `@deprecated`.

## Требования

### Типы

```ts
type ProgressionMethod =
  | { type: 'waveReview'; increments: number[] } // кг, по возрастанию, кратны 1,25; например [2.5, 5]
  | { type: 'none' };

type ProgramProgression = Record<string /* variant */, ProgressionMethod>;
```

- `validateProgression(progression, variants)`: метод есть у каждого варианта, лишних нет; `increments` непустой, по возрастанию, каждое > 0 и кратно 1,25. Ошибки — тем же форматом, что `validateRule` (путь + код).

### Факты и рекомендация

- `collectReviewFacts(input)` → по одному упражнению за блок, без недели разгрузки и без подходов с модификаторами:
  `{ sessionsPlanned, sessionsLogged, setsPlanned, setsDone, maxMissedReps, loweredSessions, readiness: { green, orange, red } }`.
  Подход «по плану»: повторений ≥ `repsMin` и вес ≥ планового. Тренировка «со снижением»: хотя бы один подход с весом ниже планового.
- `recommendReview(facts, method, settings = DEFAULT_WAVE_REVIEW_SETTINGS)` → `{ increment: number /* 0 = оставить */, reason: 'allDone' | 'nearMiss' | 'tiredDays' | 'incomplete' | 'miss' | 'lowered' }`:

| Результат             | Условие (по порядку проверки)                 |
| --------------------- | --------------------------------------------- |
| 0, `miss`             | `maxMissedReps > nearMissMaxReps` (2)         |
| 0, `lowered`          | `loweredSessions ≥ 1`                         |
| меньшая, `incomplete` | `sessionsLogged < sessionsPlanned`            |
| меньшая, `nearMiss`   | `maxMissedReps ≥ 1`                           |
| меньшая, `tiredDays`  | `orange ≥ 2` или `red ≥ 1`                    |
| большая, `allDone`    | иначе (все по плану, `red = 0`, `orange ≤ 1`) |

«Меньшая/большая» — первая/последняя из `increments`; если прибавка одна, обе — она. `DEFAULT_WAVE_REVIEW_SETTINGS = { nearMissMaxReps: 2, orangeDaysForSmaller: 2, redDaysForSmaller: 1 }`.

### Прибавка и прошлый вес

- `oneRepMaxForIncrement(rule, oneRepMax, increment, ctx)` → новый 1ПМ (округление 0,1), такой что плановый вес (`totalLoad`) самой тяжёлой не-разгрузочной недели вырос ровно на `increment`.
  - `repWave` 3 подхода [6–8, 4–5, 2–3, разгрузка], 1ПМ 140 → самая тяжёлая неделя — 2–3. Если её вес был 117,5, после +5 должен быть 122,5; остальные недели растут меньше.
  - `straight`: вес всех недель растёт на `increment`.
  - `bodyweightLoaded`: формула от полного веса (тело + отягощение), отягощение растёт на `increment`.
  - Проверка на округление 1,25: результат `workingLoad` от нового 1ПМ даёт ровно `old + increment` (тест на 20 случайных 1ПМ 40–250 кг).
- `previousBlockLoad(rule, previousOneRepMax, position, ctx)` → плановый вес той же недели по 1ПМ до последней прибавки; `null`, если прошлого 1ПМ нет.
- `lowerSuggestion({ planned, repsMin, performedReps, previousLoad, roundTo })` → вес для подсказки или `null`:
  - `null`, если провал не явный (`repsMin − reps ≤ nearMissMaxReps`);
  - `previousLoad`, если он ниже планового;
  - иначе (первого блока нет) — план × 0,95 с округлением вниз до 1,25.

## Критерии приёмки

- [x] Каждая строка таблицы рекомендации и её границы покрыты тестами: оранжевых 1 и 2, красных 0 и 1, недобор 2 и 3, одна прибавка в `increments`
- [x] `oneRepMaxForIncrement`: пример 117,5 → 122,5 и тест на 20 случайных 1ПМ проходят для `repWave`, `straight` и турника с весом тела 80 кг
- [x] `collectReviewFacts` не учитывает неделю разгрузки и паузные подходы (тест)
- [x] `lowerSuggestion` для 3 повторений при плане 6–8 и прошлом весе 22,5 при плане 25 даёт 22,5; без прошлого — 23,75
- [x] `validateProgression` ловит: нет варианта, лишний вариант, пустые прибавки, 3 кг
- [x] `pnpm --filter @athletic/core test` и `pnpm lint && pnpm build && pnpm test` зелёные

## Открытые вопросы

- Нет.

## Результат

**Сделано** — только `packages/core`, без БД, API и веба:

- **`progression-method.ts`:**
  - типы `ProgressionMethod` (`waveReview` с `increments` | `none`), `ProgramProgression`, `PROGRESSION_METHOD_TYPES`;
  - `validateProgression(progression, variants)` — ошибки тем же форматом `"путь:код"`, что `validateRule`: `strength:missing_method`, `power:unknown_variant`, `volume:unknown_type`, `strength.increments:empty | not_ascending`, `strength.increments.1:not_positive | not_a_multiple` (кратность `INCREMENT_STEP` = 1,25).
- **`wave-review.ts`:**
  - `collectReviewFacts(sessions)` — факты за блок без недели разгрузки и без слотов с модификаторами. На входе по каждой запланированной тренировке: план (подходы, нижняя граница, вес) и факт (светофор, подходы) или `null`, если тренировка не записана.
  - `recommendReview(facts, method, settings)` — таблица из ТЗ в том же порядке проверки; `DEFAULT_WAVE_REVIEW_SETTINGS`.
  - `oneRepMaxForIncrement(rule, 1ПМ, Δ, ctx)` и `topWeek` — самая тяжёлая не-разгрузочная неделя и 1ПМ, при котором её вес ровно +Δ.
  - `previousBlockLoad`, `lowerSuggestion`.
- `nextOneRepMax` и `completeBump` помечены `@deprecated`. Внутри core на них поставлены точечные исключения `no-deprecated` с причиной: это само старое правило и его тест, удаляются в 009.

**Как гарантирована точная прибавка.** Новый 1ПМ = (вес топ-недели + Δ) / процент топ-недели. При нём сырой вес равен цели, а цель кратна 1,25. Округление 1ПМ до 0,1 сдвигает вес меньше чем на 0,1 кг — меньше половины шага, — поэтому округлённый план ровно `старый + Δ`. Для турника и брусьев то же на полном весе: вес тела в формуле не меняется, растёт отягощение. Если план был «без отягощения» (вес ниже веса тела), прибавка всё равно даёт ровно Δ отягощения.

**Тесты (26 новых, core — 62):**

- каждая строка таблицы рекомендации, порядок проверки и границы: оранжевых 1 и 2, красных 0 и 1, недобор 2 и 3, одна прибавка в `increments`;
- `oneRepMaxForIncrement`:
  - пример 117,5 → 122,5;
  - ровно +Δ на 20 случайных 1ПМ 40–250 кг при +2,5 и +5 для `repWave`, `straight` и турника с весом тела 80 кг;
  - у турника отягощение растёт на Δ, вес тела остаётся 80;
- `collectReviewFacts` не учитывает разгрузку и паузные слоты; недостающие подходы считаются как 0 повторений;
- `lowerSuggestion`: 3 повторения при плане 6–8 → 22,5 с прошлым весом, 23,75 без него;
- `validateProgression`: нет варианта, лишний вариант, пустые прибавки, 3 кг, порядок, неизвестный тип.

`pnpm lint && pnpm build && pnpm test` зелёные.

**Отклонения и уточнения:**

- **«Недобор за тренировку» (`maxMissedReps`) — сумма по подходам тренировки**, как в существующем `evaluateSession`; недостающий подход считается как 0 повторений. Порог «явного провала» сравнивается с этой суммой, как требует таблица ТЗ.
- **`lowerSuggestion`, если прошлый вес есть, но не ниже плана, предлагает план −5%.** ТЗ описывает только два случая: прошлый вес ниже плана и «прошлого блока нет». При плане 0 (без отягощения) подсказки нет.
- **`oneRepMaxForIncrement` для `blockStep` берёт блок из `ctx.block`** (по умолчанию 0): у этого правила вес зависит от блока, а не от недели. Для `waveReview` блоки не нужны (SPEC R10: объёмный вариант — `none`), но функция от этого не ломается.

**Осталось:** перевести API на методы прогрессии и удалить старое правило — [009](009-progression-in-block.md).
