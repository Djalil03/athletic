import { useTranslation } from 'react-i18next';
import type { PlannedExerciseDto } from '@/shared/api';
import { Select } from '@/shared/ui';

/** "Exercise of choice" slot: the planned exercise or one of its alternatives. */
export function SwapExercise({
  planned,
  value,
  onSwap,
}: {
  planned: PlannedExerciseDto;
  value: string;
  onSwap: (exerciseId: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <Select
      label={t('today.swap')}
      value={value}
      onChange={onSwap}
      options={[planned.exercise, ...planned.alternatives].map((e) => ({
        value: e.id,
        label: e.name,
      }))}
    />
  );
}
