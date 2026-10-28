import { useQueryClient } from '@tanstack/react-query';
import { Lightbulb, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { invalidateDiary, mealTitle } from '@/entities/nutrition';
import {
  addFoodEntry,
  dismissNutritionIdea,
  getGetNutritionIdeaQueryKey,
  useGetNutritionIdea,
} from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { errorText, formatKg, formatNumber } from '@/shared/lib';
import { Button, Card, IconButton, toast } from '@/shared/ui';

const pad = (n: number) => String(n).padStart(2, '0');
/** The device's time, HH:MM: the idea is for the evening (from 15:00). */
const localTime = (at: Date = new Date()) => `${pad(at.getHours())}:${pad(at.getMinutes())}`;

/**
 * «Идея под остаток» (task 057, SPEC app-v2 N7): for the day shown, from 15:00 with enough left —
 * «Осталось … Например: куриная грудка 200 г + гречка 200 г — 494 ккал, 68 г белка», «Добавить в
 * {приём}» (an entry per item) and «×» for today. Nothing when the server has no idea.
 */
export function IdeaCard({
  date,
  time: given,
}: {
  date: string;
  /** HH:MM; the device's time now unless given (a story). */
  time?: string;
}) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const qc = useQueryClient();
  const [time] = useState(() => given ?? localTime());
  const params = { date, localTime: time };
  const idea = useGetNutritionIdea(params);
  const [busy, setBusy] = useState(false);
  const data = idea.data;
  if (!data) return null;

  const meal = mealTitle(data.meal, t);
  const items = data.items
    .map((i) => `${i.food.name} ${t('nutrition.gramsOnly', { grams: formatKg(i.grams, locale) })}`)
    .join(' + ');

  const add = async () => {
    setBusy(true);
    try {
      for (const i of data.items)
        await addFoodEntry({
          clientId: crypto.randomUUID(),
          date,
          mealId: data.meal.id,
          foodId: i.food.id,
          grams: i.grams,
        });
      // The diary, its ring and the idea itself (what is left now) follow.
      await invalidateDiary(qc);
      toast(t('addFood.added', { meal }));
    } catch (e) {
      toast(errorText(t, e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const dismiss = async () => {
    qc.setQueryData(getGetNutritionIdeaQueryKey(params), null);
    await dismissNutritionIdea({ date }).catch((e: unknown) => toast(errorText(t, e), 'error'));
  };

  return (
    <Card tone="flat" className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <h2 className="heading m-0 inline-flex items-center gap-2">
          <Lightbulb size={20} strokeWidth={2.2} aria-hidden className="text-accent-ink" />
          {t('idea.title')}
        </h2>
        <IconButton aria-label={t('idea.close')} onClick={() => void dismiss()}>
          <X size={20} strokeWidth={2.4} aria-hidden />
        </IconButton>
      </div>
      <p className="body-sm m-0 text-ink-muted">
        {t('idea.left', {
          kcal: formatNumber(data.remaining.kcal, locale),
          p: formatNumber(data.remaining.protein, locale),
        })}
      </p>
      <p className="body m-0">
        {t('idea.example', {
          items,
          kcal: formatNumber(data.kcal, locale),
          p: formatNumber(data.protein, locale),
        })}
      </p>
      <Button variant="secondary" className="self-start" loading={busy} onClick={() => void add()}>
        {t('idea.add', { meal })}
      </Button>
    </Card>
  );
}
