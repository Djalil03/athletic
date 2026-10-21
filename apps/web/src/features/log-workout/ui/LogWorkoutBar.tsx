import type { Readiness } from '@athletic/core';
import { useTranslation } from 'react-i18next';
import type { ExerciseEntry } from '@/entities/workout';
import { useLogWorkout, type TodayDto, type WorkoutResultDto } from '@/shared/api';
import { errorText } from '@/shared/lib';
import { LegacyButton, ErrorNote } from '@/shared/ui';

interface Props {
  plan: TodayDto;
  readiness: Readiness | null;
  /** Same order as plan.exercises. */
  entries: ExerciseEntry[];
  /** Shown above the button (e.g. "rate your readiness first"). */
  warn: string | null;
  onNeedReadiness: () => void;
  onLogged: (result: WorkoutResultDto, names: Record<string, string>) => void;
}

/**
 * Sends the sets marked done. The server recomputes the plan and checks the session;
 * exercises with no done sets are left out.
 */
export function LogWorkoutBar({
  plan,
  readiness,
  entries,
  warn,
  onNeedReadiness,
  onLogged,
}: Props) {
  const { t } = useTranslation();
  const log = useLogWorkout();

  const submit = async () => {
    if (!readiness) {
      onNeedReadiness();
      return;
    }
    const exercises = plan.exercises
      .map((p, i) => {
        const e = entries[i];
        const sets = e.sets
          .filter((s) => s.done)
          .map((s) => ({ load: Number(s.load.replace(',', '.')) || 0, reps: s.reps }));
        return { sessionExerciseId: p.sessionExerciseId, exerciseId: e.exerciseId, sets };
      })
      .filter((e) => e.sets.length > 0);

    const res = await log
      .mutateAsync({
        data: {
          userProgramId: plan.userProgram.id,
          sessionId: plan.sessionId,
          readiness,
          exercises,
        },
      })
      .catch(() => null);
    if (!res) return;
    const names: Record<string, string> = {};
    for (const p of plan.exercises) {
      names[p.exercise.id] = p.exercise.name;
      for (const a of p.alternatives) names[a.id] = a.name;
    }
    onLogged(res, names);
  };

  return (
    <div className="sticky bottom-4 flex flex-col gap-3">
      {warn && <ErrorNote>{warn}</ErrorNote>}
      {log.error ? <ErrorNote>{errorText(t, log.error)}</ErrorNote> : null}
      <LegacyButton
        onClick={submit}
        disabled={log.isPending}
        className="w-full shadow-[0_8px_32px_rgba(0,0,0,0.45)]"
      >
        {log.isPending ? t('today.saving') : t('today.finish')}
      </LegacyButton>
    </div>
  );
}
