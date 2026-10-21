import { useTranslation } from 'react-i18next';
import type { PlannedExerciseDto } from '@/shared/api';

/** "Exercise of choice" slot: pick the planned exercise or one of its alternatives. */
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
    <label className="flex items-center gap-3 text-sm text-dust">
      {t('today.swap')}
      <select
        value={value}
        onChange={(e) => onSwap(e.target.value)}
        className="h-10 min-w-0 flex-1 rounded-xl border border-rail bg-mat-raised px-3 text-chalk"
      >
        <option value={planned.exercise.id}>{planned.exercise.name}</option>
        {planned.alternatives.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
    </label>
  );
}
