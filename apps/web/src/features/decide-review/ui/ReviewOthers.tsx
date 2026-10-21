import { useTranslation } from 'react-i18next';
import type { CycleReviewExerciseDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { formatKg } from '@/shared/lib';
import { Card, Select } from '@/shared/ui';
import { displayOrder, optionLabel } from '../lib/options';

/** The other main lifts (legs, arm): name, the advice, a compact choice each. */
export function ReviewOthers({
  lifts,
  choices,
  onChange,
}: {
  lifts: readonly CycleReviewExerciseDto[];
  choices: Record<string, number>;
  onChange: (exerciseId: string, increment: number) => void;
}) {
  const { t } = useTranslation();
  const locale = currentLocale();
  return (
    <Card tone="flat" className="flex flex-col gap-4">
      <h2 className="heading m-0">{t('review.others')}</h2>
      <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {lifts.map((lift) => (
          // Name left (wraps if long), choice right: the same line for every lift.
          <li key={lift.exerciseId} className="grid grid-cols-[1fr_auto] items-center gap-4">
            <span className="flex min-w-0 flex-col">
              <span className="label">{lift.name}</span>
              <span className="body-sm text-ink-muted">
                {lift.recommended > 0
                  ? t('review.advice', { kg: formatKg(lift.recommended, locale) })
                  : t('review.adviceKeep')}
              </span>
            </span>
            <Select
              label={`${t('review.choice')}: ${lift.name}`}
              hideLabel
              value={String(choices[lift.exerciseId] ?? lift.recommended)}
              onChange={(v) => onChange(lift.exerciseId, Number(v))}
              options={displayOrder(lift.options).map((o) => ({
                value: String(o),
                label: optionLabel(o, t, locale),
              }))}
              className="w-32"
            />
          </li>
        ))}
      </ul>
    </Card>
  );
}
