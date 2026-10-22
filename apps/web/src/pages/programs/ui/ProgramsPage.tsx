import { PROGRAM_GOALS, PROGRAM_LEVELS } from '@athletic/core';
import { Link } from '@tanstack/react-router';
import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ProgramVersionCard } from '@/features/program-version';
import { RecommendSheet } from '@/features/recommend-program';
import {
  useActiveProgram,
  useListPrograms,
  type ListProgramsGoal,
  type ListProgramsLevel,
} from '@/shared/api';
import { cn, errorText } from '@/shared/lib';
import { Button, Card, ErrorNote, Spinner } from '@/shared/ui';
import { ProgramCard } from './ProgramCard';

const DAYS = [2, 3, 4, 5, 6] as const;

/** A row of single-choice chips; the chosen one again clears it. */
function FilterChips<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T | null) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="label mb-1 text-ink-muted">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value === o.value;
          return (
            <button
              key={String(o.value)}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? null : o.value)}
              className={cn(
                'min-h-10 rounded-pill border px-4 text-sm transition-colors',
                on
                  ? 'border-ink bg-primary text-on-primary'
                  : 'border-line text-ink-muted hover:border-line-strong hover:text-ink',
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** The running programme, if any: its name, where it is, the way to today's session. */
function RunningProgram() {
  const { t } = useTranslation();
  const active = useActiveProgram();
  const p = active.data;
  if (!p) return null;
  return (
    <Card tone="flat" className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-col gap-0.5">
        <span className="label text-ink-muted">{t('programs.running')}</span>
        <span className="heading">{p.programName}</span>
        <span className="body-sm text-ink-muted">
          {t('programs.runningWeek', { block: p.position.block + 1, week: p.position.week + 1 })}
        </span>
      </div>
      <Button asChild variant="secondary">
        <Link to="/">{t('programs.toToday')}</Link>
      </Button>
    </Card>
  );
}

/**
 * «Программы» (task 035, SPEC programs 4): the running programme and its version on top, «Подобрать
 * программу», chips by goal, days and experience, and the catalogue under them.
 */
export function ProgramsPage() {
  const { t } = useTranslation();
  const [goal, setGoal] = useState<ListProgramsGoal | null>(null);
  const [days, setDays] = useState<number | null>(null);
  const [level, setLevel] = useState<ListProgramsLevel | null>(null);
  const [picking, setPicking] = useState(false);
  const filtered = goal !== null || days !== null || level !== null;
  const programs = useListPrograms({
    ...(goal && { goal }),
    ...(days !== null && { days }),
    ...(level && { level }),
  });
  // The whole catalogue, for the sports the pick can offer.
  const all = useListPrograms();
  const sports = [
    ...new Set((all.data ?? []).filter((p) => p.goal === 'sport').map((p) => p.sport)),
  ];

  return (
    <div className="flex flex-col gap-6">
      <h1 className="display m-0">{t('programs.title')}</h1>
      <RunningProgram />
      {/* The running programme as the athlete changed it, if they did (021). */}
      <ProgramVersionCard />

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          variant="primary"
          size="lg"
          className="sm:flex-1"
          block
          onClick={() => setPicking(true)}
        >
          <Sparkles aria-hidden strokeWidth={2.2} className="size-5" />
          {t('programs.pickCta')}
        </Button>
        {/* One's own: workouts saved from free ones, and a programme of them (task 038). */}
        <Button asChild variant="secondary" size="lg" className="sm:flex-1" block>
          <Link to="/my-workouts">{t('myWorkouts.title')}</Link>
        </Button>
      </div>
      <RecommendSheet
        open={picking}
        onOpenChange={setPicking}
        sports={sports}
        onSeeAll={(g) => {
          setGoal(g);
          setDays(null);
          setLevel(null);
        }}
      />

      <section aria-label={t('programs.filters')} className="flex flex-col gap-4">
        <FilterChips
          label={t('programs.filterGoal')}
          value={goal}
          onChange={setGoal}
          options={PROGRAM_GOALS.map((g) => ({ value: g, label: t(`programs.goal.${g}`) }))}
        />
        <FilterChips
          label={t('programs.filterDays')}
          value={days}
          onChange={setDays}
          options={DAYS.map((d) => ({ value: d, label: String(d) }))}
        />
        <FilterChips
          label={t('programs.filterLevel')}
          value={level}
          onChange={setLevel}
          options={PROGRAM_LEVELS.map((l) => ({ value: l, label: t(`programs.level.${l}`) }))}
        />
      </section>

      {programs.error ? (
        <ErrorNote>{errorText(t, programs.error)}</ErrorNote>
      ) : !programs.data ? (
        <Spinner />
      ) : programs.data.length === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <p className="body m-0 text-ink-muted">{t('programs.empty')}</p>
          {filtered && (
            <Button
              variant="secondary"
              onClick={() => {
                setGoal(null);
                setDays(null);
                setLevel(null);
              }}
            >
              {t('programs.resetFilters')}
            </Button>
          )}
        </div>
      ) : (
        programs.data.map((p) => <ProgramCard key={p.id} program={p} />)
      )}
    </div>
  );
}
