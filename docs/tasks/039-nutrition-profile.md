# 039 — Питание: профиль и норма (core + API)

**Статус:** сделано
**Связано:** SPEC [`docs/specs/nutrition.md`](../specs/nutrition.md), раздел 4, решение 1; заменяет [004](004-nutrition.md)

## Зачем

По параметрам и цели получить дневную норму КБЖУ, которая сама обновляется при новом весе.

## Объём

**Входит:** профиль питания, расчёт нормы (core уже есть — проверить и дополнить), своя норма, пересчёт по весу.

**Не входит (не делать):** продукты (040–041), дневник (042), веб (043).

## Требования

### Core (`nutrition.ts`)

- Проверить `dailyTargets` против SPEC:
  - Миффлин — Сан-Жеор × активность;
  - цель: сушка −15%, поддержание, набор +10%;
  - белок 2,0 г/кг, жиры 0,9 г/кг, углеводы — остаток;
  - округление: ккал до 10, граммы до 1.
- Коэффициенты — в `DEFAULT_NUTRITION_SETTINGS`.
- Активность — 5 уровней с ключами: `sedentary` 1,2 / `light` 1,375 / `moderate` 1,55 / `high` 1,725 / `athlete` 1,9. У каждого уровня описание в i18n («сидячая работа, 1–3 тренировки в неделю»…).
- Тест: мужчина, 30 лет, 180 см, 80 кг, `moderate`, набор → ожидаемые числа (посчитать в тесте явно).

### Данные (БД)

- `nutrition_profiles`:
  - `user_id`;
  - `sex`;
  - `birth_date`;
  - `height_cm`;
  - `activity`;
  - `goal`;
  - `custom_targets jsonb null` (`{ kcal, protein, fat, carbs }`);
  - `updated_at`.

### API

| Метод | Путь                      | Что делает                                                                                            | Ошибки                                        |
| ----- | ------------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| GET   | /api/me/nutrition/profile | профиль или `null`                                                                                    | —                                             |
| PUT   | /api/me/nutrition/profile | профиль; `customTargets` — своя норма или `null`                                                      | `invalid_profile` 400                         |
| GET   | /api/me/nutrition/targets | норма на дату: своя или рассчитанная по весу на эту дату (последний вес тела ≤ даты); `basedOnWeight` | `profile_required` 409, `weight_required` 409 |

- Своя норма: при новом весе — флаг `weightChangedSinceCustom` в ответе `targets` (для напоминания).

## Критерии приёмки

- [x] Тест core: пример выше даёт числа из теста; сушка — −15%; белок 160 г
- [x] E2E: новый вес тела → `targets` пересчитана; со своей нормой — не пересчитана, флаг `weightChangedSinceCustom`
- [x] E2E: без веса → 409 `weight_required`
- [x] `pnpm api:client`, `pnpm lint && pnpm build && pnpm test` зелёные

## Открытые вопросы

- Нет.

## Результат

**Сделано:**

- **Core `nutrition.ts`** приведён к SPEC:
  - активность `sedentary` 1,2 / `light` 1,375 / `moderate` 1,55 / `high` 1,725 / `athlete` 1,9 (`ACTIVITY_LEVELS`; было `veryHigh`);
  - цель `cut` −15 % (было −20 %) / `maintain` / `bulk` +10 % (`NUTRITION_GOALS`);
  - ккал округляются до 10, граммы — до 1; все коэффициенты — в `DEFAULT_NUTRITION_SETTINGS`;
  - новое: `ageOn(birthDate, date)` и `validateNutritionProfile` (общая проверка для API и анкеты).
  - Тест `nutrition.test` на явных числах: мужчина, 30 лет, 180 см, 80 кг, `moderate`, набор:
    - BMR 1780, поддержание 2759;
    - норма 3030 ккал, белок 160 г, жиры 72 г, углеводы 436 г;
    - сушка 2350 ккал (−15 %);
    - женщина / `athlete` — отдельный пример.
- **БД (миграция `0016_nutrition_profiles`):** `nutrition_profiles` — пол, дата рождения, рост, активность, цель, `custom_targets`, `custom_weight_kg` (вес, при котором задана своя норма), `updated_at`.
- **Модуль `nutrition` (DDD, как остальные):** вес тела берёт через порт `BodyWeightReader`, его реализует training (`BodyWeightService.latestOn` — последний вес ≤ даты).
- **API:**
  - `GET /me/nutrition/profile` (`null` до анкеты);
  - `PUT /me/nutrition/profile` (400 `invalid_profile` с ошибками у полей);
  - `GET /me/nutrition/targets?date=`:
    - своя норма или расчёт по весу на дату; в ответе `source`, `basedOnWeight`, `weightChangedSinceCustom`;
    - 409 `profile_required` / `weight_required`;
  - `pnpm api:client` выполнен.
- **E2E `nutrition-profile.e2e.test.ts` (4):**
  - без профиля — `null` и 409; без веса — 409 `weight_required`;
  - 80 кг → 3030 / 160 г; новый вес 85 → пересчёт; на вчера — по вчерашнему весу; сушка −15 %;
  - своя норма не пересчитывается; новый вес → `weightChangedSinceCustom`; повторное сохранение той же нормы напоминание не снимает; выключение своей нормы → снова расчёт;
  - ошибки анкеты у полей.
- **i18n:** описания пяти уровней активности и целей на трёх языках (для анкеты 043), kk помечены для вычитки.
- `pnpm lint && pnpm build && pnpm test` зелёные: core 129, api 156, web 74.

**Отклонения:**

- **Свой enum `nutrition_activity`** с ключом `athlete`. В `users` с первого ТЗ лежат неиспользуемые колонки `sex`, `birth_year`, `height_cm`, `activity` (enum с `veryHigh`). Я их не трогал: профиль питания — отдельная таблица по ТЗ. Колонки можно убрать отдельной миграцией.
- **`custom_weight_kg` сверх ТЗ** — по нему считается `weightChangedSinceCustom`.
- **Даты targets не ограничены окном** «сегодня ± дни»: норму на прошлый день можно смотреть для истории дневника.

**Осталось:**

- продукты — 040–041;
- дневник — 042;
- веб — 043–044.
