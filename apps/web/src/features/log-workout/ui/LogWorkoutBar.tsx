import { useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { setsLine, workoutExercises, type Notebook } from '@/entities/workout';
import {
  getGetOneRepMaxHistoryQueryKey,
  getGetTodayQueryKey,
  getListProgressExercisesQueryKey,
  getListWorkoutsQueryKey,
  useLogWorkout,
  type TodayDto,
  type WorkoutResultDto,
} from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { errorText, localIsoDate } from '@/shared/lib';
import { Button, ErrorNote } from '@/shared/ui';

/** What the result screen needs to know about each exercise of the session. */
export type LoggedExercises = Record<
  string,
  {
    name: string;
    bodyweightLoaded: boolean;
    primaryMuscles?: string[];
    /** The sets done, «3 × 50 × 12» (the result screen, task 051). */
    line?: string;
  }
>;

interface Props {
  /** The session's plan; null for a free workout. */
  plan: TodayDto | null;
  /** A free workout started from «моя тренировка»: its slots move their weights (task 037). */
  sourceSessionId?: string;
  notebook: Notebook;
  /** Shown above the button (e.g. "rate your readiness first"). */
  warn: string | null;
  onNeedReadiness: () => void;
  onLogged: (result: WorkoutResultDto, exercises: LoggedExercises) => void;
  /** Over the button, in the same glass: the rest bar, «Фокус»'s «Сделал» (task 050). */
  extra?: ReactNode;
  /** Not the main action right now («Фокус» with sets left): a secondary button. */
  quiet?: boolean;
}

/**
 * Sends the workout as it was done (task 016): the exercises in their order, the ticked sets
 * with their rest, the note. The server recomputes the plan and checks the session. The
 * clientId lives in the notebook (and its draft), so a retry after a dropped connection — even
 * after a reload — is recognised and recorded only once (task 007).
 */
export function LogWorkoutBar({
  plan,
  sourceSessionId,
  notebook,
  warn,
  onNeedReadiness,
  onLogged,
  extra,
  quiet = false,
}: Props) {
  const { t } = useTranslation();
  const log = useLogWorkout();
  const qc = useQueryClient();

  const submit = async () => {
    // A programme session needs the readiness; a free one may go without.
    if (plan && !notebook.readiness) {
      onNeedReadiness();
      return;
    }
    const common = {
      clientId: notebook.clientId,
      performedOn: localIsoDate(),
      ...(notebook.notes.trim() && { notes: notebook.notes.trim() }),
      // From the opening of the notebook: the server tells the duration by it (task 048).
      ...(notebook.startedAt && { startedAt: notebook.startedAt }),
      exercises: workoutExercises(notebook),
    };
    const data = plan
      ? {
          ...common,
          userProgramId: plan.userProgram.id,
          sessionId: plan.sessionId,
          readiness: notebook.readiness!,
        }
      : {
          ...common,
          kind: 'free' as const,
          ...(notebook.readiness && { readiness: notebook.readiness }),
          ...(sourceSessionId && { sourceSessionId }),
        };
    const res = await log.mutateAsync({ data }).catch(() => null);
    if (!res) return;
    // Today, the progress screen and the feed are stale now.
    for (const queryKey of [
      getGetTodayQueryKey(),
      getListWorkoutsQueryKey(),
      getListProgressExercisesQueryKey(),
      getGetOneRepMaxHistoryQueryKey(),
    ]) {
      void qc.invalidateQueries({ queryKey });
    }
    const exercisesById: LoggedExercises = {};
    for (const e of notebook.exercises) {
      exercisesById[e.exercise.id] = {
        name: e.exercise.name,
        bodyweightLoaded: e.exercise.bodyweightLoaded,
        primaryMuscles: e.exercise.primaryMuscles,
        ...(!e.removed && e.sets.some((s) => s.done) && { line: setsLine(e, currentLocale()) }),
      };
    }
    for (const p of plan?.exercises ?? []) {
      for (const e of [p.exercise, ...p.alternatives])
        exercisesById[e.id] ??= { name: e.name, bodyweightLoaded: e.bodyweightLoaded };
    }
    onLogged(res, exercisesById);
  };

  return (
    // Glass over the scrolling sets, right above the bottom navigation (--nav-h from AppShell).
    <div className="sticky bottom-[calc(var(--nav-h)+var(--space-3))] z-20 -mx-2 flex flex-col gap-2 rounded-xl bg-glass p-2 shadow-lg [-webkit-backdrop-filter:var(--glass-blur)] [backdrop-filter:var(--glass-blur)] md:bottom-4">
      {warn && <ErrorNote>{warn}</ErrorNote>}
      {log.error ? <ErrorNote>{errorText(t, log.error)}</ErrorNote> : null}
      {extra}
      <Button
        variant={quiet ? 'secondary' : 'primary'}
        size={quiet ? 'md' : 'lg'}
        block
        onClick={() => void submit()}
        loading={log.isPending}
        loadingText={t('today.saving')}
      >
        {t('today.finish')}
      </Button>
    </div>
  );
}
