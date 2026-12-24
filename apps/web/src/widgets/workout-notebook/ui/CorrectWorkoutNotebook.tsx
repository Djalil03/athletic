import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { correctionOf, SaveCorrectionBar, updateCorrectionSet } from '@/features/correct-workout';
import { SetRow } from '@/features/log-set';
import { formatRest } from '@/features/rest-timer';
import type { WorkoutHistoryItemDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { formatDay } from '@/shared/lib';
import { Badge, Card, TextArea } from '@/shared/ui';

interface Props {
  workout: WorkoutHistoryItemDto;
  onSaved: () => void;
  onLocked: () => void;
  /** «Отмена»: the page goes back to the feed. */
  onCancel: () => void;
  /** Whether the weights, reps or note differ from the saved ones: the page asks before leaving. */
  onDirtyChange?: (dirty: boolean) => void;
}

const NOTE_MAX = 1000;

/**
 * The notebook correcting a saved workout (task 022, SPEC notebook E1): the same exercises and
 * sets, but only weights, reps and the note change — nothing is added, removed, moved or
 * replaced, and there is no tick: every set here was done.
 */
export function CorrectWorkoutNotebook({
  workout,
  onSaved,
  onLocked,
  onCancel,
  onDirtyChange,
}: Props) {
  const { t } = useTranslation();
  const [c, setC] = useState(() => correctionOf(workout));
  const phase = workout.phase ?? 'accumulation';
  // Unsaved edits (task 066): the page asks before leaving.
  const [initial] = useState(() => JSON.stringify(correctionOf(workout)));
  const dirty = JSON.stringify(c) !== initial;
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {workout.phase && <Badge tone={workout.phase}>{t(`phase.${workout.phase}`)}</Badge>}
          <span className="body-sm text-ink-muted">
            {t('correct.title', { date: formatDay(workout.performedOn, currentLocale()) })}
          </span>
        </div>
        <h1 className="display m-0">{workout.sessionName ?? t('notebook.free')}</h1>
      </header>

      <ol className="m-0 flex list-none flex-col gap-4 p-0">
        {c.exercises.map((e, ei) => (
          <li key={ei}>
            <Card tone="raised" className="flex flex-col gap-4">
              <h3 className="heading m-0">{e.name}</h3>
              <ol className="m-0 flex list-none flex-col gap-2 p-0">
                {e.sets.map((s, si) => (
                  <SetRow
                    key={s.id}
                    index={si}
                    set={{ load: s.load, reps: s.reps, done: true }}
                    phase={phase}
                    checkable={false}
                    hint={
                      s.restSeconds !== null
                        ? t('notebook.rest', { time: formatRest(s.restSeconds) })
                        : null
                    }
                    onChange={(update) =>
                      setC((now) =>
                        updateCorrectionSet(now, ei, si, (set) => {
                          const next = update({ load: set.load, reps: set.reps, done: true });
                          return { ...set, load: next.load, reps: next.reps };
                        }),
                      )
                    }
                  />
                ))}
              </ol>
            </Card>
          </li>
        ))}
      </ol>

      <Card tone="flat">
        <TextArea
          label={t('notebook.noteLabel')}
          value={c.notes}
          maxLength={NOTE_MAX}
          rows={3}
          onChange={(ev) => {
            const notes = ev.target.value;
            setC((now) => ({ ...now, notes }));
          }}
        />
      </Card>

      <SaveCorrectionBar
        workoutId={workout.id}
        correction={c}
        onSaved={onSaved}
        onLocked={onLocked}
        onCancel={onCancel}
      />
    </div>
  );
}
