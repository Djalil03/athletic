import type { Readiness } from '@athletic/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { phaseAt } from '@/entities/cycle';
import { initialEntry, type ExerciseEntry } from '@/entities/workout';
import { LogWorkoutBar, type LoggedExercises } from '@/features/log-workout';
import { ReadinessLights } from '@/features/rate-readiness';
import type { TodayDto, WorkoutResultDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { Badge, Card } from '@/shared/ui';
import { ExerciseCard } from '@/widgets/exercise-card';

/** One session of the week being done: readiness, the exercise cards, "Записать тренировку". */
export function SessionView({
  plan,
  onLogged,
}: {
  plan: TodayDto;
  onLogged: (result: WorkoutResultDto, exercises: LoggedExercises) => void;
}) {
  const { t } = useTranslation();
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
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={phase}>{t(`phase.${phase}`)}</Badge>
          <span className="body-sm text-ink-muted">
            {t('week.position', {
              block: position.block + 1,
              week: position.week + 1,
              total: position.weeksPerBlock,
            })}
          </span>
        </div>
        <p className="body-sm m-0 text-ink-muted">
          {t('today.programLine', {
            program: programName,
            variant: variantName.toLocaleLowerCase(currentLocale()),
          })}
        </p>
        <h1 className="display m-0">{plan.sessionName}</h1>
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
