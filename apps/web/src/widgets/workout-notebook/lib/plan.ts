import type { TFunction } from 'i18next';
import type { NotebookExercise } from '@/entities/workout';
import type { PlannedExerciseDto } from '@/shared/api';
import { formatKg } from '@/shared/lib';

/** The plan applies to the planned exercise only (a replacement is done by eye). */
export const planFor = (item: NotebookExercise, planned: PlannedExerciseDto | null) =>
  planned && item.exercise.id === planned.exercise.id ? planned : null;

/** «+22,5» for pull-ups and dips (the added weight), «50» otherwise. */
export const kgOf = (item: NotebookExercise, v: number, locale: string) =>
  `${item.exercise.bodyweightLoaded && v > 0 ? '+' : ''}${formatKg(v, locale)}`;

/** No weight to show: pull-ups and dips below body weight or at zero. */
export const isUnweighted = (item: NotebookExercise, plan: PlannedExerciseDto | null) =>
  plan !== null &&
  item.exercise.bodyweightLoaded &&
  (plan.belowBodyweight || plan.prescribedLoad === 0);

/** «3 × 6–8 · +15 кг · 72% от 1ПМ»: what the plan says, as far as it says. */
export function planLine(
  item: NotebookExercise,
  planned: PlannedExerciseDto | null,
  t: TFunction,
  locale: string,
): string {
  const plan = planFor(item, planned);
  if (!plan) return '';
  const hasReps = plan.repsMin !== null && plan.repsMin !== undefined;
  const reps = hasReps
    ? plan.repsMin === plan.repsMax
      ? String(plan.repsMin)
      : `${String(plan.repsMin)}–${String(plan.repsMax)}`
    : null;
  const load =
    plan.prescribedLoad !== null && plan.prescribedLoad !== undefined && !plan.needsOneRepMax
      ? isUnweighted(item, plan)
        ? t('today.unweighted')
        : `${kgOf(item, plan.prescribedLoad, locale)} ${t('today.kg')}`
      : null;
  return [
    reps ? `${String(plan.sets)} × ${reps}` : null,
    load,
    plan.percent !== null && plan.percent !== undefined && !plan.needsOneRepMax
      ? t('today.percentOf1rm', { p: Math.round(plan.percent * 100) })
      : null,
  ]
    .filter(Boolean)
    .join(' · ');
}
