import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getGetTodayQueryKey,
  getListBodyMetricsQueryKey,
  getListProgressExercisesQueryKey,
  useAddBodyMetric,
} from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { errorText, formatKg, localIsoDate, parseDecimal } from '@/shared/lib';
import { Button, TextField, toast } from '@/shared/ui';

/**
 * Today's body weight in one tap. Saving refreshes the weight chart, the added-weight 1RM and
 * today's plan (pull-up and dip weights depend on it).
 */
export function LogBodyWeight({ latest }: { latest: number | null }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const add = useAddBodyMetric();
  const [value, setValue] = useState(latest !== null ? formatKg(latest, currentLocale()) : '');
  const [invalid, setInvalid] = useState(false);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const weightKg = parseDecimal(value);
    if (!(weightKg >= 20 && weightKg <= 300)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    const ok = await add
      .mutateAsync({ data: { weightKg, measuredOn: localIsoDate() } })
      .then(() => true)
      .catch(() => false);
    if (!ok) return;
    await Promise.all([
      qc.invalidateQueries({ queryKey: getListBodyMetricsQueryKey() }),
      qc.invalidateQueries({ queryKey: getListProgressExercisesQueryKey() }),
      qc.invalidateQueries({ queryKey: getGetTodayQueryKey() }),
    ]);
    toast(t('progress.saved'));
  };

  return (
    // items-start + mt-8 on the button: it lines up with the input whether or not a note shows.
    <form onSubmit={save} className="flex items-start gap-3">
      <TextField
        label={t('progress.today')}
        suffix={t('today.kg')}
        numeric
        value={value}
        onChange={(e) => setValue(e.target.value)}
        error={
          invalid ? t('progress.weightRange') : add.error ? errorText(t, add.error) : undefined
        }
        className="flex-1"
      />
      <Button type="submit" variant="secondary" loading={add.isPending} className="mt-8">
        {t('progress.save')}
      </Button>
    </form>
  );
}
