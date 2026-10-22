# 031 — Core: двойная и линейная прогрессия

**Статус:** готово к работе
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

- [ ] 3×8–12, 40 кг: 12/12/12 → 42,5, `increase`; 12/11/10 → 40, `hold`; дважды подряд 9/8/7 → `rollback` 35
- [ ] Гантели шаг 2 и 1 по настройке; присед со штангой — 5; подтягивания — 2,5 к отягощению
- [ ] 5×5: успешная → +2,5 (присед +5), три неудачи → `rollback` −10%
- [ ] Лишние подходы не мешают росту; недостающий плановый подход = не дошёл до верха
- [ ] `validateRule` / `validateProgression` ловят `repsMin > repsMax`, `double`-вариант со слотом `repWave`
- [ ] `pnpm lint && pnpm build && pnpm test` зелёные

## Открытые вопросы

- Нет.

## Результат

_Заполняет агент после выполнения: что сделано, отклонения от ТЗ и почему, что осталось._
