import { useQueryClient } from '@tanstack/react-query';
import { Plus, Repeat } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { amountText, invalidateDiary, macrosText, mealTitle } from '@/entities/nutrition';
import { useCopyNutritionDay, type DayMealDto, type EntryDto, type MealDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { errorText, formatNumber, shiftIsoDate } from '@/shared/lib';
import { Button, Card, toast } from '@/shared/ui';
import { EntrySheet } from './EntrySheet';
import { FrequentFoods } from './FrequentFoods';

/**
 * A meal of the day (task 043, SPEC nutrition 5): its totals in one line, the entries (a tap
 * edits one), «Частое» (054), «Добавить» and «Повторить вчерашний {приём}» when yesterday had
 * something here. An empty one is a single line, «{Приём} · пусто» with «Добавить» (task 058).
 */
export function MealCard({
  meal,
  date,
  meals,
  repeatable,
  onAdd,
}: {
  meal: DayMealDto;
  /** The day shown (YYYY-MM-DD). */
  date: string;
  /** The shown meals, to move an entry into. */
  meals: MealDto[];
  /** Yesterday has entries in this meal. */
  repeatable: boolean;
  onAdd: (meal: DayMealDto) => void;
}) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const qc = useQueryClient();
  const copy = useCopyNutritionDay();
  const [editing, setEditing] = useState<EntryDto | null>(null);
  const title = mealTitle(meal, t);

  const repeat = async () => {
    const res = await copy
      .mutateAsync({ date, data: { fromDate: shiftIsoDate(date, -1), mealId: meal.id } })
      .catch((e: unknown) => {
        toast(errorText(t, e), 'error');
        return null;
      });
    if (!res) return;
    await invalidateDiary(qc);
    toast(
      res.copied > 0 ? t('nutrition.repeated', { count: res.copied }) : t('nutrition.repeatedNone'),
    );
  };

  const empty = meal.entries.length === 0;
  const add = (
    <Button
      onClick={() => onAdd(meal)}
      aria-label={t('nutrition.addTo', { meal: title })}
      disabled={meal.hidden}
      className="shrink-0"
    >
      <Plus size={18} strokeWidth={2.4} aria-hidden />
      {t('nutrition.add')}
    </Button>
  );
  const repeatButton = repeatable && !meal.hidden && (
    <Button variant="ghost" loading={copy.isPending} onClick={() => void repeat()}>
      <Repeat size={18} strokeWidth={2.2} aria-hidden />
      {t('nutrition.repeat', { meal: title.toLowerCase() })}
    </Button>
  );

  return (
    <Card tone="flat" className="flex flex-col gap-3">
      {empty ? (
        <header className="flex items-center justify-between gap-3">
          <h2 className="heading m-0 min-w-0 truncate">
            {title}
            <span className="text-ink-muted"> · {t('nutrition.emptyMeal')}</span>
          </h2>
          {add}
        </header>
      ) : (
        <header className="flex flex-col gap-0.5">
          <h2 className="heading m-0">{title}</h2>
          <p className="body-sm m-0 text-ink-muted tabular-nums">
            {macrosText(meal.total, t, locale)}
          </p>
        </header>
      )}

      {!empty && (
        <ul className="m-0 flex list-none flex-col p-0">
          {meal.entries.map((e) => (
            <li key={e.id} className="border-t border-line first:border-t-0">
              <button
                type="button"
                onClick={() => setEditing(e)}
                className="flex min-h-12 w-full items-center gap-3 rounded-md py-2 text-left hover:bg-surface-sunken"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="body truncate">{e.food.name}</span>
                  <span className="body-sm text-ink-muted">{amountText(e, t, locale)}</span>
                </span>
                <span className="body shrink-0 tabular-nums">
                  {formatNumber(e.nutrients.kcal, locale)}{' '}
                  <span className="body-sm text-ink-muted">{t('nutrition.kcal')}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {!meal.hidden && <FrequentFoods mealId={meal.id} mealTitle={title} date={date} />}

      {empty ? (
        repeatButton && <div className="flex">{repeatButton}</div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {add}
          {repeatButton}
        </div>
      )}

      {editing && (
        <EntrySheet
          key={editing.id}
          entry={editing}
          meals={meals}
          open
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
        />
      )}
    </Card>
  );
}
