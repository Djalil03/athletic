import type { Readiness } from '@athletic/core';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getGetTodayQueryKey, useGetToday, useLogWorkout } from '../api/generated/me/me';
import type { TodayDto, WorkoutResultDto } from '../api/generated/model';
import { CycleStrip } from '../components/CycleStrip';
import { ExerciseCard, initialEntry, type ExerciseEntry } from '../components/ExerciseCard';
import { ReadinessPicker } from '../components/ReadinessPicker';
import { Button, ErrorNote, Spinner } from '../components/ui';
import { errorText } from '../lib/errors';
import { kg, PHASE_COLOR, phaseOf } from '../lib/phase';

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
    return <ResultView result={result.res} names={result.names} onDone={() => setResult(null)} />;
  if (!today.data) {
    return (
      <section className="flex flex-col items-start gap-4 py-10">
        <h1 className="font-display text-3xl font-bold">{t('today.noProgram')}</h1>
        <p className="max-w-md text-dust">{t('today.noProgramHint')}</p>
        <Link to="/programs">
          <Button>{t('today.pickProgram')}</Button>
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
  const log = useLogWorkout();

  const submit = async () => {
    if (!readiness) {
      setWarn(t('today.needReadiness'));
      document.getElementById('readiness')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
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

      <div className="sticky bottom-4 flex flex-col gap-3">
        {warn && <ErrorNote>{warn}</ErrorNote>}
        {log.error ? <ErrorNote>{errorText(t, log.error)}</ErrorNote> : null}
        <Button
          onClick={submit}
          disabled={log.isPending}
          className="w-full shadow-[0_8px_32px_rgba(0,0,0,0.45)]"
        >
          {log.isPending ? t('today.saving') : t('today.finish')}
        </Button>
      </div>
    </div>
  );
}

/** After logging: what happened to each lift's 1RM. The one orchestrated motion moment of the app. */
function ResultView({
  result,
  names,
  onDone,
}: {
  result: WorkoutResultDto;
  names: Record<string, string>;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const done = async () => {
    await qc.invalidateQueries({ queryKey: getGetTodayQueryKey() });
    onDone();
  };
  const tone: Record<string, string> = {
    complete: 'var(--color-plate-green)',
    nearMiss: 'var(--color-plate-yellow)',
    miss: 'var(--color-plate-red)',
    firstSession: 'var(--color-plate-blue)',
  };

  return (
    <section className="flex flex-col gap-6 py-4">
      <h1 className="font-display text-4xl font-bold">{t('result.title')}</h1>
      <ol className="flex flex-col gap-3">
        <AnimatePresence>
          {result.results.map((r, i) => (
            <motion.li
              key={r.exerciseId}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 * i, duration: 0.28 }}
              className="flex flex-col gap-3 rounded-3xl bg-mat p-5"
              style={{ borderLeft: `6px solid ${tone[r.outcome]}` }}
            >
              <p className="font-semibold">{names[r.exerciseId] ?? ''}</p>
              <p className="text-sm text-dust">{t(`result.${r.outcome}`)}</p>
              {r.oneRepMaxAfter !== null && r.oneRepMaxAfter !== undefined && (
                <p className="flex items-baseline gap-3">
                  <span className="text-sm text-dust">{t('result.oneRepMax')}</span>
                  {r.oneRepMaxBefore !== null &&
                    r.oneRepMaxBefore !== undefined &&
                    r.oneRepMaxBefore !== r.oneRepMaxAfter && (
                      <span className="numeral text-xl text-dust line-through decoration-1">
                        {kg(r.oneRepMaxBefore)}
                      </span>
                    )}
                  <span className="numeral text-3xl font-bold" style={{ color: tone[r.outcome] }}>
                    {kg(r.oneRepMaxAfter)}
                  </span>
                  <span className="text-sm text-dust">{t('today.kg')}</span>
                </p>
              )}
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
      <Button onClick={done}>{t('result.done')}</Button>
    </section>
  );
}
