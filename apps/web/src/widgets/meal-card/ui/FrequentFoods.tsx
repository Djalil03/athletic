import { useQueryClient } from '@tanstack/react-query';
import { Pin, Plus } from 'lucide-react';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { amountText, invalidateDiary } from '@/entities/nutrition';
import { addFoodEntry, deleteFoodEntry, type EntryDto, type FrequentFoodDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { errorText, formatNumber } from '@/shared/lib';
import { toast } from '@/shared/ui';
import { useFrequent } from '../model/frequent';

/** A press this long pins or unpins (SPEC app-v2 N1). */
const LONG_PRESS_MS = 500;
/** «Отменить» stays this long. */
const UNDO_MS = 5000;

/**
 * «Частое» under a meal (task 054, SPEC app-v2 N1): a row of «Творог 242 +» — a tap writes the
 * food with last time's amount and offers «Отменить» for 5 s; a long press (or the context menu
 * key) pins or unpins it. Pinned ones come first, with a small pin. Nothing to show — no row.
 */
export function FrequentFoods({
  mealId,
  mealTitle,
  date,
}: {
  mealId: string;
  mealTitle: string;
  /** The day shown (YYYY-MM-DD). */
  date: string;
}) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const qc = useQueryClient();
  const { list, toggle } = useFrequent(mealId);
  const press = useRef<{ timer: number; long: boolean } | null>(null);
  const items = list.data ?? [];
  if (items.length === 0) return null;

  const add = async (f: FrequentFoodDto) => {
    const entry = await addFoodEntry({
      clientId: crypto.randomUUID(),
      date,
      mealId,
      foodId: f.food.id,
      ...(f.measureKey && f.measureAmount != null
        ? { measureKey: f.measureKey, amount: f.measureAmount }
        : { grams: f.grams }),
    }).catch((e: unknown) => {
      toast(errorText(t, e), 'error');
      return null;
    });
    if (!entry) return;
    await invalidateDiary(qc);
    toast(
      t('nutrition.frequentAdded', { name: f.food.name, kcal: formatNumber(f.kcal, locale) }),
      'success',
      {
        duration: UNDO_MS,
        action: {
          label: t('nutrition.undo'),
          onAction: () =>
            void deleteFoodEntry(entry.id)
              .then(() => invalidateDiary(qc))
              .catch((e: unknown) => toast(errorText(t, e), 'error')),
        },
      },
    );
  };

  const startPress = (f: FrequentFoodDto) => {
    const timer = window.setTimeout(() => {
      if (press.current) press.current.long = true;
      void toggle(f.food.id, f.food.name);
    }, LONG_PRESS_MS);
    press.current = { timer, long: false };
  };
  const endPress = () => {
    if (press.current) window.clearTimeout(press.current.timer);
  };

  return (
    <ul
      className="-mx-4 m-0 flex list-none gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      aria-label={t('nutrition.frequentOf', { meal: mealTitle })}
    >
      {items.map((f) => (
        <li key={f.food.id} className="shrink-0">
          <button
            type="button"
            aria-label={t('nutrition.frequentAdd', {
              name: f.food.name,
              amount: amountText(
                {
                  grams: f.grams,
                  measureKey: f.measureKey as EntryDto['measureKey'],
                  measureAmount: f.measureAmount ?? null,
                },
                t,
                locale,
              ),
              kcal: formatNumber(f.kcal, locale),
            })}
            aria-description={f.pinId ? t('nutrition.pinnedHint') : t('nutrition.pinHint')}
            onPointerDown={() => startPress(f)}
            onPointerUp={endPress}
            onPointerLeave={endPress}
            onPointerCancel={endPress}
            onClick={() => {
              // The press that pinned is not also a tap.
              if (press.current?.long) {
                press.current = null;
                return;
              }
              void add(f);
            }}
            onContextMenu={(e) => {
              // A long press on some phones, the menu key on a keyboard: pin or unpin.
              e.preventDefault();
              if (press.current?.long) return;
              endPress();
              if (press.current) press.current.long = true;
              void toggle(f.food.id, f.food.name);
            }}
            className="label inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-pill bg-surface-sunken px-3 whitespace-nowrap select-none [-webkit-touch-callout:none] hover:shadow-[inset_0_0_0_1px_var(--line)]"
          >
            {f.pinId && <Pin size={12} strokeWidth={2.4} aria-hidden className="text-ink-muted" />}
            <span className="max-w-40 truncate">{f.food.name}</span>
            <span className="caption text-ink-muted tabular-nums">
              {formatNumber(f.kcal, locale)}
            </span>
            <Plus size={16} strokeWidth={2.4} aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}
