import type { Readiness } from '@athletic/core';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PHASE_COLOR, phaseOf } from '@/entities/cycle';
import { initialEntry, type ExerciseEntry } from '@/entities/workout';
import { LogWorkoutBar } from '@/features/log-workout';
import { ReadinessPicker } from '@/features/rate-readiness';
import { useGetToday, type TodayDto, type WorkoutResultDto } from '@/shared/api';
import { errorText } from '@/shared/lib';
import { LegacyButton, ErrorNote, Spinner } from '@/shared/ui';
import { CycleStrip } from '@/widgets/cycle-strip';
import { ExerciseCard } from '@/widgets/exercise-card';
import { WorkoutResult } from '@/widgets/workout-result';

export function TodayPage() {
  const { t } = useTranslation();
  const today = useGetToday();
  const [result, setResult] = useState<{
    res: WorkoutResultDto;
    names: Record<string, string>;
  } | null>(null);

  if (today.error) return <ErrorNote>{errorText(t, today.error)}</ErrorNote>;
  if (today.isPending) return <Spinner />;
  if (result)
    return (
      <WorkoutResult result={result.res} names={result.names} onDone={() => setResult(null)} />
    );
  if (!today.data) {
    return (
      <section className="flex flex-col items-start gap-4 py-10">
        <h1 className="font-display text-3xl font-bold">{t('today.noProgram')}</h1>
        <p className="max-w-md text-dust">{t('today.noProgramHint')}</p>
        <Link to="/programs">
          <LegacyButton>{t('today.pickProgram')}</LegacyButton>
        </Link>
      </section>
    );
  }
  return (
    <SessionView
      key={today.data.sessionId}
      plan={today.data}
      onLogged={(res, names) => setResult({ res, names })}
    />
  );
}

function SessionView({
  plan,
  onLogged,
}: {
  plan: TodayDto;
  onLogged: (r: WorkoutResultDto, names: Record<string, string>) => void;
}) {
  const { t } = useTranslation();
  const { position, variant } = plan.userProgram;
  const accent =
    PHASE_COLOR[phaseOf(variant, position.block, position.week, position.weeksPerBlock)];
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [entries, setEntries] = useState<ExerciseEntry[]>(() =>
    plan.exercises.map((p) => initialEntry(p)),
  );
  const [warn, setWarn] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-8">
      <CycleStrip
        variant={variant}
        block={position.block}
        week={position.week}
        blocks={position.blocks}
        weeksPerBlock={position.weeksPerBlock}
      />

      <header className="flex flex-col gap-1">
        <p className="text-sm text-dust">{plan.userProgram.programName}</p>
        <h1 className="font-display text-4xl font-bold leading-none sm:text-5xl">
          {plan.sessionName}
        </h1>
      </header>

      <div id="readiness">
        <ReadinessPicker
          value={readiness}
          onChange={(next) => {
            setReadiness(next);
            setWarn(null);
          }}
        />
      </div>

      <div className="flex flex-col gap-4">
        {plan.exercises.map((p, i) => (
          <ExerciseCard
            key={p.sessionExerciseId}
            planned={p}
            entry={entries[i]}
            accent={accent}
            onChange={(next) => setEntries((all) => all.map((e, j) => (j === i ? next : e)))}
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
