import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { DIARY_LIMITS, type MeasureKey } from '@athletic/core';
import type { FoodDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { cn, formatKg, formatNumber } from '@/shared/lib';
import { Button, ErrorNote, SegmentedControl, Select, Stepper, TextField } from '@/shared/ui';
import {
  entryAmount,
  initialAmount,
  preview,
  switchMode,
  type AmountMode,
  type AmountState,
} from '../model/amount';

const QUICK_GRAMS = [50, 100, 150, 200];
const capitalize = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

export type EntryAmount = ReturnType<typeof entryAmount>;

/**
 * How much (task 044): grams (quick 50 / 100 / 150 / 200) or so many of the food's measure, the
 * numbers worked out at once; Enter in a field adds it.
 */
export function FoodAmount({
  food,
  mealTitle,
  onAdd,
  pending,
  error,
  confirmGrams,
}: {
  food: FoodDto;
  mealTitle: string;
  onAdd: (amount: EntryAmount) => void;
  pending: boolean;
  error?: string | null;
  /** Over 3 kg: the grams to confirm («Точно {n} г?»), the button asks it. */
  confirmGrams?: number | null;
}) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const [a, setA] = useState<AmountState>(() => initialAmount(food));
  const shown = preview(food, a);
  const measure = food.measures.find((m) => m.key === a.measureKey) ?? food.measures[0];
  const unit = (key: MeasureKey, count = 1) => t(`nutrition.measure.${key}`, { count });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (shown) onAdd(entryAmount(a, food));
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {food.measures.length > 0 && measure && (
        <SegmentedControl
          label={t('addFood.amount')}
          value={a.mode}
          onChange={(mode: AmountMode) => setA((s) => switchMode(food, s, mode))}
          options={[
            { value: 'grams', label: t('addFood.grams') },
            { value: 'measure', label: capitalize(unit(measure.key)) },
          ]}
        />
      )}

      {a.mode === 'grams' ? (
        <div className="flex flex-col gap-3">
          <TextField
            label={t('addFood.grams')}
            suffix={t('nutrition.grams')}
            numeric
            autoFocus
            step={10}
            value={a.grams}
            onChange={(e) => setA((s) => ({ ...s, grams: e.target.value }))}
          />
          <div role="group" aria-label={t('addFood.quick')} className="flex flex-wrap gap-2">
            {QUICK_GRAMS.map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={a.grams === String(g)}
                onClick={() => setA((s) => ({ ...s, grams: String(g) }))}
                className={cn(
                  'label h-10 min-w-16 rounded-pill px-4 shadow-[inset_0_0_0_1px_var(--line-strong)] tabular-nums',
                  a.grams === String(g) ? 'bg-primary text-on-primary' : 'bg-surface text-ink',
                )}
              >
                {g} {t('nutrition.grams')}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-end gap-3">
          <Stepper
            label={t('addFood.amount')}
            decreaseLabel={t('nutrition.less')}
            increaseLabel={t('nutrition.more')}
            value={a.count}
            min={DIARY_LIMITS.amountStep}
            max={DIARY_LIMITS.maxAmount}
            step={DIARY_LIMITS.amountStep}
            onChange={(count) => setA((s) => ({ ...s, count }))}
          />
          {food.measures.length > 1 ? (
            <Select
              label={t('nutrition.byMeasure')}
              hideLabel
              className="min-w-44 flex-1"
              value={a.measureKey ?? food.measures[0].key}
              onChange={(measureKey) => setA((s) => ({ ...s, measureKey }))}
              options={food.measures.map((m) => ({
                value: m.key,
                label: t('addFood.measureOption', {
                  unit: unit(m.key),
                  grams: formatKg(m.grams, locale),
                }),
              }))}
            />
          ) : (
            <span className="body text-ink-muted">{unit(a.measureKey ?? 'portion', a.count)}</span>
          )}
        </div>
      )}

      <p className="body m-0 tabular-nums" aria-live="polite">
        {shown
          ? t('addFood.preview', {
              grams: formatKg(shown.grams, locale),
              kcal: formatNumber(shown.nutrients.kcal, locale),
              protein: formatNumber(shown.nutrients.protein, locale),
              fat: formatNumber(shown.nutrients.fat, locale),
              carbs: formatNumber(shown.nutrients.carbs, locale),
            })
          : ' '}
      </p>

      {confirmGrams != null ? (
        <p className="label m-0" role="alert">
          {t('nutrition.confirmLarge', { n: formatNumber(confirmGrams, locale) })}
        </p>
      ) : error ? (
        <ErrorNote>{error}</ErrorNote>
      ) : null}

      <Button
        type="submit"
        variant="primary"
        size="lg"
        block
        disabled={!shown}
        loading={pending}
        // By a measure there is no field: Enter on the button adds (the keyboard path, 044).
        autoFocus={a.mode === 'measure'}
      >
        {confirmGrams != null
          ? t('nutrition.confirmYes', { n: formatNumber(confirmGrams, locale) })
          : t('addFood.addTo', { meal: mealTitle })}
      </Button>
    </form>
  );
}
