import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useRecommendPrograms,
  type RecommendationDto,
  type RecommendInputDtoDays,
  type RecommendInputDtoExperience,
  type RecommendInputDtoGoal,
} from '@/shared/api';
import { cn, errorText } from '@/shared/lib';
import { Badge, Button, ErrorNote, Sheet } from '@/shared/ui';

const GOALS: { value: RecommendInputDtoGoal; label: string }[] = [
  { value: 'mass', label: 'recommend.goalMass' },
  { value: 'strength', label: 'recommend.goalStrength' },
  { value: 'fitness', label: 'recommend.goalFitness' },
  { value: 'sport', label: 'recommend.goalSport' },
];
const SPORTS = ['streetlifting', 'armwrestling', 'powerlifting'] as const;
const DAYS: RecommendInputDtoDays[] = ['2', '3', '4', '5-6'];
const EXPERIENCE: RecommendInputDtoExperience[] = ['under1', '1to3', 'over3'];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Sports with a published programme; the others say «Скоро». */
  sports: readonly string[];
  /** «Смотреть все»: the catalogue for the chosen goal. */
  onSeeAll: (goal: RecommendInputDtoGoal) => void;
}

/** One big answer: a card-sized button, the chosen one pressed. */
function Answer({
  label,
  hint,
  pressed = false,
  disabled = false,
  onClick,
}: {
  label: string;
  hint?: string;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border px-5 py-3 text-left transition-colors',
        pressed
          ? 'border-ink bg-primary text-on-primary'
          : 'border-line bg-surface text-ink hover:border-line-strong',
        disabled && 'cursor-not-allowed opacity-60 hover:border-line',
      )}
    >
      <span className="body font-semibold">{label}</span>
      {hint && <span className="body-sm text-ink-muted">{hint}</span>}
    </button>
  );
}

/**
 * «Подобрать программу» (task 035, SPEC programs 4): three questions, one a screen — goal (a sport
 * asks which), days a week, experience — then up to three programmes, the first «Лучше всего
 * подходит» with the reason. The server picks them (POST /programs/recommend, core's rule).
 */
export function RecommendSheet({ open, onOpenChange, sports, onSeeAll }: Props) {
  const { t } = useTranslation();
  const recommend = useRecommendPrograms();
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState<RecommendInputDtoGoal | null>(null);
  const [sport, setSport] = useState<string | null>(null);
  const [days, setDays] = useState<RecommendInputDtoDays | null>(null);
  const [results, setResults] = useState<RecommendationDto[] | null>(null);

  const reset = () => {
    setStep(0);
    setGoal(null);
    setSport(null);
    setDays(null);
    setResults(null);
    recommend.reset();
  };
  const ask = async (experience: RecommendInputDtoExperience) => {
    if (!goal || !days) return;
    const found = await recommend
      .mutateAsync({ data: { goal, days, experience, ...(sport && { sport }) } })
      .catch(() => null);
    if (found) {
      setResults(found);
      setStep(3);
    }
  };

  const title =
    step === 0
      ? t('recommend.goal')
      : step === 1
        ? t('recommend.days')
        : step === 2
          ? t('recommend.experience')
          : t('recommend.title');

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) reset();
      }}
      title={title}
      closeLabel={t('week.close')}
      description={step < 3 ? t('recommend.step', { n: step + 1 }) : undefined}
      footer={
        step > 0 && step < 3 ? (
          <Button variant="secondary" block onClick={() => setStep(step - 1)}>
            {t('recommend.back')}
          </Button>
        ) : undefined
      }
    >
      {step === 0 && (
        <div className="flex flex-col gap-3">
          {GOALS.map((g) => (
            <Answer
              key={g.value}
              label={t(g.label)}
              pressed={goal === g.value}
              onClick={() => {
                setGoal(g.value);
                setSport(null);
                if (g.value !== 'sport') setStep(1);
              }}
            />
          ))}
          {goal === 'sport' && (
            <fieldset className="mt-2 flex flex-col gap-3">
              <legend className="label mb-2">{t('recommend.sport')}</legend>
              {SPORTS.map((s) => {
                const soon = !sports.includes(s);
                return (
                  <Answer
                    key={s}
                    label={t(`recommend.sports.${s}`)}
                    hint={soon ? t('recommend.soon') : undefined}
                    disabled={soon}
                    pressed={sport === s}
                    onClick={() => {
                      setSport(s);
                      setStep(1);
                    }}
                  />
                );
              })}
            </fieldset>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="grid grid-cols-2 gap-3">
          {DAYS.map((d) => (
            <Answer
              key={d}
              label={d.replace('-', '–')}
              pressed={days === d}
              onClick={() => {
                setDays(d);
                setStep(2);
              }}
            />
          ))}
        </div>
      )}

      {step === 2 && (
        <div className="flex flex-col gap-3">
          {EXPERIENCE.map((x) => (
            <Answer key={x} label={t(`recommend.${x}`)} onClick={() => void ask(x)} />
          ))}
          {recommend.error ? <ErrorNote>{errorText(t, recommend.error)}</ErrorNote> : null}
        </div>
      )}

      {step === 3 && results && (
        <div className="flex flex-col gap-4">
          {results.length === 0 && <p className="body m-0 text-ink-muted">{t('recommend.none')}</p>}
          {results[0]?.otherGoal && (
            <p className="body-sm m-0 text-ink-muted">{t('recommend.otherGoal')}</p>
          )}
          {results.map((r, i) => (
            <Link
              key={r.program.id}
              to="/programs/$slug"
              params={{ slug: r.program.slug }}
              onClick={() => onOpenChange(false)}
              className={cn(
                'flex flex-col gap-2 rounded-2xl border p-4 text-ink no-underline',
                i === 0 ? 'border-ink bg-surface' : 'border-line bg-surface',
              )}
            >
              {i === 0 && (
                <Badge tone="accent" className="self-start">
                  {t('recommend.best')}
                </Badge>
              )}
              {i === 1 && <span className="label text-ink-muted">{t('recommend.also')}</span>}
              <span className={i === 0 ? 'title' : 'heading'}>{r.program.name}</span>
              {r.reason && (
                <span className="body-sm text-ink-muted">{t(`recommend.reason.${r.reason}`)}</span>
              )}
              {/* The days differ: how far, so the choice is a knowing one (task 062). */}
              {r.daysGap && (
                <span className="body-sm text-ink-muted">
                  {t('recommend.daysGap', {
                    offered: r.daysGap.offered,
                    wanted: r.daysGap.wanted.replace('-', '–'),
                  })}
                </span>
              )}
            </Link>
          ))}
          <div className="flex flex-col gap-2">
            {goal && !results[0]?.otherGoal && (
              <Button
                variant="primary"
                block
                onClick={() => {
                  onSeeAll(goal);
                  onOpenChange(false);
                  reset();
                }}
              >
                {t('recommend.seeAll')}
              </Button>
            )}
            <Button asChild variant="secondary" block>
              <Link to="/workout/free" onClick={() => onOpenChange(false)}>
                {t('today.freeWorkout')}
              </Link>
            </Button>
            <Button variant="secondary" block onClick={reset}>
              {t('recommend.again')}
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
