import type { Readiness } from '@athletic/core';
import { Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { phaseAt, weekIndex } from '@/entities/cycle';
import { initialEntry, type ExerciseEntry } from '@/entities/workout';
import { isReviewPostponed, postponeReview, ReviewInvite } from '@/features/decide-review';
import { LogWorkoutBar, type LoggedExercises } from '@/features/log-workout';
import { ReadinessLights } from '@/features/rate-readiness';
import { useGetToday, type TodayDto, type WorkoutResultDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { errorText } from '@/shared/lib';
import { Badge, Button, Card, ErrorNote, Spinner } from '@/shared/ui';
import { CycleWave } from '@/widgets/cycle-wave';
import { ExerciseCard } from '@/widgets/exercise-card';
import { WorkoutResult } from '@/widgets/workout-result';

interface Logged {
  result: WorkoutResultDto;
  exercises: LoggedExercises;
  position: { block: number; week: number };
  sessionId: string;
}

export function TodayPage() {
  const { t } = useTranslation();
  const today = useGetToday();
  const [logged, setLogged] = useState<Logged | null>(null);
  // Re-renders after "later" (the choice itself lives in localStorage until the end of the day).
  const [later, setLater] = useState(0);

  if (today.error) return <ErrorNote>{errorText(t, today.error)}</ErrorNote>;
  if (today.isPending) return <Spinner />;
  if (logged)
    return (
      <WorkoutResult
        result={logged.result}
        exercises={logged.exercises}
        position={logged.position}
        loggedSessionId={logged.sessionId}
        onDone={() => setLogged(null)}
      />
    );
  if (!today.data) {
    return (
      <section className="flex flex-col items-start gap-4 py-10">
        <h1 className="display m-0">{t('today.noProgram')}</h1>
        <p className="body m-0 max-w-md text-ink-muted">{t('today.noProgramHint')}</p>
        <Button asChild variant="primary" size="lg">
          <Link to="/programs">{t('today.pickProgram')}</Link>
        </Button>
      </section>
    );
  }
  const plan = today.data;
  const { id: userProgramId, position } = plan.userProgram;
  // A block ended and its review waits: show it instead of the session, unless put off today.
  if (plan.hasPendingReview && !isReviewPostponed(userProgramId, position.block)) {
    return (
      <ReviewInvite
        block={position.block}
        onLater={() => {
          postponeReview(userProgramId, position.block);
          setLater((n) => n + 1);
        }}
      />
    );
  }
  return (
    <SessionView
      key={plan.sessionId}
      plan={plan}
      focusTitle={later > 0}
      onLogged={(result, exercises) =>
        setLogged({
          result,
          exercises,
          position: plan.userProgram.position,
          sessionId: plan.sessionId,
        })
      }
    />
  );
}

function SessionView({
  plan,
  focusTitle = false,
  onLogged,
}: {
  plan: TodayDto;
  /** After "later" the invite and its focused button are gone: focus moves to the session. */
  focusTitle?: boolean;
  onLogged: (result: WorkoutResultDto, exercises: LoggedExercises) => void;
}) {
  const { t } = useTranslation();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusTitle) title.current?.focus();
  }, [focusTitle]);
  const { position, variant, programName } = plan.userProgram;
  const phase = phaseAt(plan.cycle, position);
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [entries, setEntries] = useState<ExerciseEntry[]>(() =>
    plan.exercises.map((p) => initialEntry(p)),
  );
  // The card being done: the one the user opened, else the first with sets left.
  const [opened, setOpened] = useState<number | null>(null);
  const firstUnfinished = entries.findIndex((e) => e.sets.some((s) => !s.done));
  const expanded = opened ?? firstUnfinished;
  const [warn, setWarn] = useState<string | null>(null);
  const variantName = t(`programs.variant.${variant}`, { defaultValue: variant });

  return (
    <div className="flex flex-col gap-6">
      <Card tone="flat" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge tone={phase}>{t(`phase.${phase}`)}</Badge>
          <span className="body-sm text-ink-muted">
            {t('today.position', {
              block: position.block + 1,
              week: position.week + 1,
              total: position.weeksPerBlock,
            })}
          </span>
        </div>
        <CycleWave
          weeks={plan.cycle}
          weeksPerBlock={position.weeksPerBlock}
          current={weekIndex(position)}
          label={t('cycle.label', { weeks: plan.cycle.length })}
        />
      </Card>

      <header className="flex flex-col gap-1">
        <p className="body-sm m-0 text-ink-muted">
          {t('today.programLine', {
            program: programName,
            variant: variantName.toLocaleLowerCase(currentLocale()),
          })}
        </p>
        <h1 ref={title} tabIndex={-1} className="display m-0 outline-none">
          {plan.sessionName}
        </h1>
      </header>

      <Card tone="flat" id="readiness">
        <ReadinessLights
          value={readiness}
          onChange={(next) => {
            setReadiness(next);
            setWarn(null);
          }}
        />
      </Card>

      <div className="flex flex-col gap-4">
        {plan.exercises.map((p, i) => (
          <ExerciseCard
            key={p.sessionExerciseId}
            planned={p}
            entry={entries[i]}
            phase={phase}
            expanded={i === expanded}
            onExpand={() => setOpened(i)}
            onChange={(update) => setEntries((all) => all.map((e, j) => (j === i ? update(e) : e)))}
          />
        ))}
      </div>

      <LogWorkoutBar
        plan={plan}
        readiness={readiness}
        entries={entries}
        warn={warn}
        onNeedReadiness={() => {
          setWarn(t('today.needReadiness'));
          document
            .getElementById('readiness')
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }}
        onLogged={onLogged}
      />
    </div>
  );
}
