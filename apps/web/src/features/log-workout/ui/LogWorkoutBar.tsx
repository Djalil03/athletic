import type { Readiness } from '@athletic/core';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ExerciseEntry } from '@/entities/workout';
import {
  getGetOneRepMaxHistoryQueryKey,
  getListProgressExercisesQueryKey,
  getListWorkoutsQueryKey,
  useLogWorkout,
  type TodayDto,
  type WorkoutResultDto,
} from '@/shared/api';
import { errorText, localIsoDate, parseDecimal } from '@/shared/lib';
import { Button, ErrorNote } from '@/shared/ui';

/** What the result screen needs to know about each exercise of the session. */
export type LoggedExercises = Record<string, { name: string; bodyweightLoaded: boolean }>;

interface Props {
  plan: TodayDto;
  readiness: Readiness | null;
  /** Same order as plan.exercises. */
  entries: ExerciseEntry[];
  /** Shown above the button (e.g. "rate your readiness first"). */
  warn: string | null;
  onNeedReadiness: () => void;
  onLogged: (result: WorkoutResultDto, exercises: LoggedExercises) => void;
}

/**
 * Sends the sets marked done. The server recomputes the plan and checks the session;
 * exercises with no done sets are left out. The clientId is made once per opened workout, so a
 * retry after a dropped connection is recognised and recorded only once (task 007).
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
  const qc = useQueryClient();
  const [clientId] = useState(() => crypto.randomUUID());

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
          .map((s) => ({ load: parseDecimal(s.load) || 0, reps: s.reps }));
        return { sessionExerciseId: p.sessionExerciseId, exerciseId: e.exerciseId, sets };
      })
      .filter((e) => e.sets.length > 0);

    const res = await log
      .mutateAsync({
        data: {
          clientId,
          performedOn: localIsoDate(),
          userProgramId: plan.userProgram.id,
          sessionId: plan.sessionId,
          readiness,
          exercises,
        },
      })
      .catch(() => null);
    if (!res) return;
    // The progress screen is stale now: new 1RM points and a new row in the feed.
    for (const queryKey of [
      getListWorkoutsQueryKey(),
      getListProgressExercisesQueryKey(),
      getGetOneRepMaxHistoryQueryKey(),
    ]) {
      void qc.invalidateQueries({ queryKey });
    }
    const exercisesById: LoggedExercises = {};
    for (const p of plan.exercises) {
      for (const e of [p.exercise, ...p.alternatives])
        exercisesById[e.id] = { name: e.name, bodyweightLoaded: e.bodyweightLoaded };
    }
    onLogged(res, exercisesById);
  };

  return (
    // Glass over the scrolling sets, right above the bottom navigation (--nav-h from AppShell).
    <div className="sticky bottom-[calc(var(--nav-h)+var(--space-3))] z-20 -mx-2 flex flex-col gap-3 rounded-xl bg-glass p-2 shadow-lg [-webkit-backdrop-filter:var(--glass-blur)] [backdrop-filter:var(--glass-blur)] md:bottom-4">
      {warn && <ErrorNote>{warn}</ErrorNote>}
      {log.error ? <ErrorNote>{errorText(t, log.error)}</ErrorNote> : null}
      <Button
        variant="primary"
        size="lg"
        block
        onClick={submit}
        loading={log.isPending}
        loadingText={t('today.saving')}
      >
        {t('today.finish')}
      </Button>
    </div>
  );
}
