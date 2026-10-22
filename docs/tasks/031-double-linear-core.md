# 031 — Core: двойная и линейная прогрессия

**Статус:** сделано
**Связано:** SPEC [`docs/specs/programs.md`](../specs/programs.md), раздел 3 и решения 1–2; дальше — 032, 036

## Зачем

Обычному посетителю зала не нужен 1ПМ: вес растёт, когда добрал повторения. Чистые функции в `packages/core` с тестами, без БД, API и веба.

## Объём

**Входит:** правила `double` и `linear`, методы прогрессии, шаг по оборудованию, следующий вес, откат, старт без веса.

**Не входит (не делать):** хранение весов (032), интерфейс (036).

## Требования

- **Правила слота:**
  - `DoubleRule { type: 'double'; sets; repsMin; repsMax }`;
  - `LinearRule { type: 'linear'; sets; reps }`;
  - добавить в `ProgressionRule`;
  - `validateRule`: `1 ≤ repsMin ≤ repsMax ≤ 30`, подходы 1–10.
- **Методы:** `ProgressionMethod` += `{ type: 'double' }`, `{ type: 'linear' }`. `validateProgression`: у варианта с `double` все слоты — `double` или `free`; с `linear` — `linear` или `free`.
- **Шаг:**
  - `loadStep(exercise, settings)`:
    - штанга, тренажёр, блок — 2,5;
    - гантели и гири — `settings.dumbbellStep` (по умолчанию 2);
    - упражнения с движением `squat`, `hinge`, `single-leg` на штанге или тренажёре — 5;
    - упражнения с весом тела — 2,5 к отягощению.
  - `DEFAULT_LOAD_STEP_SETTINGS`.
- **Двойная:** `nextDoubleLoad({ rule, load, sets: performed[], failuresInRow, step })` → `{ load, failuresInRow, suggestion: 'increase' | 'hold' | 'rollback' }`:
  - все плановые подходы `≥ repsMax` → `load + step`, `increase`;
  - иначе, если хотя бы один подход `< repsMin` → `failuresInRow + 1`; при 2 → `rollback` с весом `floorToStep(load × 0,9)`, сам вес не меняется до согласия атлета;
  - иначе `hold`, `failuresInRow = 0`.
- **Линейная:** `nextLinearLoad` — все подходы `≥ reps` → `+step`; иначе неудача; 3 подряд → `rollback` −10%.
- **Старт:** `planExercise` для `double` / `linear` без веса → `prescribedLoad: null`, `pickWeight: { targetReps: repsMax | reps }`; `lastTime` используется клиентом как подсказка.
- Пороги (0,9, 2 и 3 неудачи) — в `DEFAULT_DOUBLE_SETTINGS` / `DEFAULT_LINEAR_SETTINGS`.

## Критерии приёмки

- [x] 3×8–12, 40 кг: 12/12/12 → 42,5, `increase`; 12/11/10 → 40, `hold`; дважды подряд 9/8/7 → `rollback` 35
- [x] Гантели шаг 2 и 1 по настройке; присед со штангой — 5; подтягивания — 2,5 к отягощению
- [x] 5×5: успешная → +2,5 (присед +5), три неудачи → `rollback` −10%
- [x] Лишние подходы не мешают росту; недостающий плановый подход = не дошёл до верха
- [x] `validateRule` / `validateProgression` ловят `repsMin > repsMax`, `double`-вариант со слотом `repWave`
- [x] `pnpm lint && pnpm build && pnpm test` зелёные

## Открытые вопросы

- Нет.

## Результат

**Сделано (core):**

- **Правила слота** (`progression.ts`):
  - `DoubleRule { type: 'double'; sets; repsMin; repsMax }` и `LinearRule { type: 'linear'; sets; reps }`;
  - `ProgressionRule = OneRepMaxRule | WeightRule`, где `OneRepMaxRule` — прежние `repWave` / `blockStep` / `straight` / `percentWeeks`;
  - защитники типа `isWeightRule`, `isOneRepMaxRule`.
- **План весового правила:** `planWeight(rule, { slotLoad, exercise, bodyweight })`:
  - каждую неделю одно и то же, без разгрузки;
  - без веса — `load: null`, `pickWeight: { targetReps: repsMax | reps }`;
  - для турника и брусьев `totalLoad` = вес тела + отягощение.
  - `weeksPerBlock` для весовых правил — `null`, `cycleOutline` — пусто (волны нет).
- **Проверки:**
  - `validateRule`: `1 ≤ repsMin ≤ repsMax ≤ 30`, подходы 1–10 (`WEIGHT_RULE_LIMITS`);
  - методы `{ type: 'double' }`, `{ type: 'linear' }` в `ProgressionMethod`;
  - `validateProgression(progression, variants, slots)` отдаёт `<слот>.rules.<вариант>:rule_mismatch`. У `double` / `linear` слоты только своего типа или `free`; у методов 1ПМ — ни одного весового.
- **`weight-progression.ts`:**
  - `loadStep` и `DEFAULT_LOAD_STEP_SETTINGS`:
    - штанга, тренажёр, блок — 2,5;
    - ноги (`squat` / `hinge` / `single-leg`) на штанге или тренажёре — 5;
    - гантели и гири — `dumbbellStep`, по умолчанию 2;
    - с весом тела — 2,5 к отягощению.
  - `floorToStep`.
  - `nextDoubleLoad` и `nextLinearLoad` → `{ load, failuresInRow, suggestion, rollbackLoad }`. Пороги — в `DEFAULT_DOUBLE_SETTINGS` (0,9; 2) и `DEFAULT_LINEAR_SETTINGS` (0,9; 3).
  - Учитываются только плановые подходы: лишние не мешают, недостающий считается как 0 повторений.
- **Тесты:** `weight-progression.test.ts` (12) — все критерии приёмки.

**Чтобы всё собиралось и было согласовано (API и веб):**

- **API:**
  - итог волны (`reviewedSlots`, `GetCycleReview`) берёт только правила 1ПМ;
  - `SessionPlan` для весового правила даёт подходы и повторения без веса;
  - `OneRepMax.afterSession` при методах `double` / `linear` 1ПМ не трогает;
  - `program-draft` передаёт слоты в `validateProgression`, ошибка `rule_mismatch` встаёт на правило слота;
  - `openapi.json` и клиент обновлены: в `ProgressionMethodDto` есть `double` / `linear`.
- **Редактор программ (`/admin/programs`):**
  - типы правил «Двойная» (подходы, повторения от–до) и «Линейная» (подходы × повторения), без интенсивности, с подсказкой;
  - методы «Двойная» и «Линейная»;
  - превью цикла для весовых правил не строится;
  - проверка формы ловит `rule_mismatch` (тест в `draft.test.ts`);
  - строки на трёх языках, kk помечены для вычитки.
- `pnpm lint && pnpm build && pnpm test` зелёные: core 117, api 125, web 63. `check:design` — 0.

**Отклонения:**

- **План весового правила — отдельная функция `planWeight`, а не `planExercise`.**
  - У `planExercise` план всегда с весом от 1ПМ (`load.percent`, `belowBodyweight`), а весовому правилу нужен вес слота или «подбери вес».
  - Отдельный тип не даёт перепутать одно с другим. `planExercise` теперь принимает только правила 1ПМ и свободное.
- **`nextDoubleLoad` принимает `reps: number[]`, а не `sets: performed[]`:** для решения нужны только повторения подходов по порядку.
- **Ноги в шаге 5 кг определяются ещё и по основным мышцам** (квадрицепс, бицепс бедра, ягодицы): у импортированных упражнений (024) нет движений.
- **Текст ошибки `reps_out_of_range` по-прежнему «от 1 до 20»** — это граница для правил 1ПМ; у весовых правил граница 30.

**Осталось:**

- хранение рабочих весов по слотам, подстановка в план и смена после тренировки — 032. До неё у весового слота в плане `needsOneRepMax: true`, и вес подбирается на глаз;
- интерфейс атлета — 036.
