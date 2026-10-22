import type { GymSwap } from '@athletic/core';
import { useTranslation } from 'react-i18next';
import type { ExerciseDto } from '@/shared/api';
import { Button, Card } from '@/shared/ui';

interface Props {
  swaps: GymSwap<ExerciseDto>[];
  /** slot id → the exercise taken instead; what is here goes into their version (017). */
  chosen: Record<string, string>;
  onChange: (chosen: Record<string, string>) => void;
  /** slot id → its session's name: one lift may be in two sessions. */
  sessionOf?: Record<string, string>;
}

/**
 * «Нет в вашем зале» at the start (task 035): each exercise the gym lacks with the first
 * alternative it has; one tap takes it, another gives it back. Without an alternative the athlete
 * picks one at the session (the notebook's picker, 026).
 */
export function GymSwaps({ swaps, chosen, onChange, sessionOf = {} }: Props) {
  const { t } = useTranslation();
  if (swaps.length === 0) return null;
  return (
    <section className="flex flex-col gap-3" aria-labelledby="gym-swaps">
      <div className="flex flex-col gap-1">
        <h2 id="gym-swaps" className="heading m-0">
          {t('start.noGym')}
        </h2>
        <p className="body-sm m-0 text-ink-muted">{t('start.noGymHint')}</p>
      </div>
      {swaps.map((s) => {
        const taken = chosen[s.slotId] !== undefined;
        return (
          <Card key={s.slotId} tone="flat" className="flex flex-col gap-3">
            {sessionOf[s.slotId] && (
              <span className="body-sm text-ink-muted">{sessionOf[s.slotId]}</span>
            )}
            <p className={taken ? 'label m-0 text-ink-muted line-through' : 'label m-0'}>
              {s.exercise.name}
            </p>
            {s.replacement ? (
              taken ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="body-sm">
                    {t('start.replaced', { name: s.replacement.name })}
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      const { [s.slotId]: _, ...rest } = chosen;
                      onChange(rest);
                    }}
                  >
                    {t('start.undo')}
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  block
                  onClick={() => onChange({ ...chosen, [s.slotId]: s.replacement!.id })}
                >
                  {t('start.replaceWith', { name: s.replacement.name })}
                </Button>
              )
            ) : (
              <p className="body-sm m-0 text-ink-muted">{t('start.noReplacement')}</p>
            )}
          </Card>
        );
      })}
    </section>
  );
}
