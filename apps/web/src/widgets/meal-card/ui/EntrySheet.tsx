import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DIARY_LIMITS, type MeasureKey } from '@athletic/core';
import { amountText, invalidateDiary, mealTitle } from '@/entities/nutrition';
import {
  ApiError,
  useDeleteFoodEntry,
  useUpdateFoodEntry,
  type EntryDto,
  type MealDto,
} from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { errorText, formatKg, formatNumber, parseDecimal } from '@/shared/lib';
import {
  Button,
  ErrorNote,
  SegmentedControl,
  Select,
  Sheet,
  Stepper,
  TextField,
  toast,
} from '@/shared/ui';
import { useFrequent } from '../model/frequent';

type Mode = 'grams' | 'measure';

/**
 * An entry of the diary (task 043): the amount in grams or by the food's measure, the meal, or
 * delete it. The kcal preview scales the entry's own snapshot, as the server does.
 */
export function EntrySheet({
  entry,
  meals,
  open,
  onOpenChange,
}: {
  entry: EntryDto;
  /** The shown meals, to move the entry into. */
  meals: MealDto[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const qc = useQueryClient();
  const update = useUpdateFoodEntry();
  const remove = useDeleteFoodEntry();
  // «Закрепить» / «Открепить» in «Частое» of the entry's meal (task 054).
  const { pinOf, toggle } = useFrequent(entry.mealId);
  const entryMeal = meals.find((m) => m.id === entry.mealId);
  const measures = entry.food.measures;
  const [mode, setMode] = useState<Mode>(entry.measureKey ? 'measure' : 'grams');
  const [grams, setGrams] = useState(formatKg(entry.grams, locale));
  const [measureKey, setMeasureKey] = useState<MeasureKey>(
    entry.measureKey ?? measures[0]?.key ?? 'portion',
  );
  const [amount, setAmount] = useState(entry.measureAmount ?? 1);
  const [mealId, setMealId] = useState(entry.mealId);
  const [confirm, setConfirm] = useState<number | null>(null);

  const measure = measures.find((m) => m.key === measureKey);
  const newGrams = mode === 'grams' ? parseDecimal(grams) : (measure?.grams ?? 0) * amount;
  const valid = Number.isFinite(newGrams) && newGrams > 0;
  const kcal = valid ? (entry.nutrients.kcal / entry.grams) * newGrams : 0;

  const save = async (confirmed = false) => {
    const res = await update
      .mutateAsync({
        id: entry.id,
        data: {
          ...(mode === 'grams' ? { grams: newGrams } : { measureKey, amount }),
          ...(mealId !== entry.mealId && { mealId }),
          ...(confirmed && { confirm: true }),
        },
      })
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.message === 'amount_too_large') setConfirm(newGrams);
        return null;
      });
    if (!res) return;
    await invalidateDiary(qc);
    toast(t('nutrition.entrySaved'));
    onOpenChange(false);
  };

  const del = async () => {
    const ok = await remove
      .mutateAsync({ id: entry.id })
      .then(() => true)
      .catch(() => false);
    if (!ok) return;
    await invalidateDiary(qc);
    toast(t('nutrition.entryDeleted'));
    onOpenChange(false);
  };

  const error = update.error ?? remove.error;
  const tooLarge = error instanceof ApiError && error.message === 'amount_too_large';
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={entry.food.name}
      description={amountText(entry, t, locale)}
      closeLabel={t('nutrition.cancel')}
      footer={
        <div className="flex flex-col gap-2">
          {confirm !== null ? (
            <Button variant="primary" size="lg" block onClick={() => void save(true)}>
              {t('nutrition.confirmYes', { n: formatNumber(confirm, locale) })}
            </Button>
          ) : (
            <Button
              variant="primary"
              size="lg"
              block
              disabled={!valid}
              loading={update.isPending}
              onClick={() => void save()}
            >
              {t('nutrition.save')}
            </Button>
          )}
          <Button variant="ghost" block onClick={() => void toggle(entry.food.id, entry.food.name)}>
            {pinOf(entry.food.id)
              ? t('nutrition.unpin')
              : t('nutrition.pinIn', { meal: entryMeal ? mealTitle(entryMeal, t) : '' })}
          </Button>
          <Button variant="ghost" block loading={remove.isPending} onClick={() => void del()}>
            {t('nutrition.deleteEntry')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {measures.length > 0 && (
          <SegmentedControl
            label={t('nutrition.amount')}
            value={mode}
            onChange={(m) => {
              setMode(m);
              setConfirm(null);
            }}
            options={[
              { value: 'grams', label: t('nutrition.byGrams') },
              { value: 'measure', label: t('nutrition.byMeasure') },
            ]}
          />
        )}
        {mode === 'grams' || measures.length === 0 ? (
          <TextField
            label={t('nutrition.byGrams')}
            suffix={t('nutrition.grams')}
            numeric
            value={grams}
            onChange={(e) => {
              setGrams(e.target.value);
              setConfirm(null);
            }}
          />
        ) : (
          <div className="flex flex-wrap items-end gap-3">
            <Stepper
              label={t('nutrition.amount')}
              decreaseLabel={t('nutrition.less')}
              increaseLabel={t('nutrition.more')}
              value={amount}
              min={DIARY_LIMITS.amountStep}
              max={DIARY_LIMITS.maxAmount}
              step={DIARY_LIMITS.amountStep}
              onChange={setAmount}
            />
            <Select
              label={t('nutrition.byMeasure')}
              hideLabel
              className="min-w-40 flex-1"
              value={measureKey}
              onChange={setMeasureKey}
              options={measures.map((m) => ({
                value: m.key,
                label: `${t(`nutrition.measure.${m.key}`, { count: 1 })} · ${formatKg(m.grams, locale)} ${t('nutrition.grams')}`,
              }))}
            />
          </div>
        )}
        <p className="body-sm m-0 text-ink-muted tabular-nums" aria-live="polite">
          {valid
            ? `${formatKg(Math.round(newGrams * 10) / 10, locale)} ${t('nutrition.grams')} · ${formatNumber(kcal, locale)} ${t('nutrition.kcal')}`
            : null}
        </p>
        {meals.length > 1 && (
          <Select
            label={t('nutrition.meal')}
            value={mealId}
            onChange={setMealId}
            options={meals.map((m) => ({ value: m.id, label: mealTitle(m, t) }))}
          />
        )}
        {confirm !== null || tooLarge ? (
          <p className="label m-0" role="alert">
            {t('nutrition.confirmLarge', { n: formatNumber(confirm ?? newGrams, locale) })}
          </p>
        ) : error ? (
          <ErrorNote>{errorText(t, error)}</ErrorNote>
        ) : null}
      </div>
    </Sheet>
  );
}
