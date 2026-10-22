import type { SlotRule } from '@athletic/core';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { ProgramBadges, setsReps } from '@/entities/program';
import { useGetProgram } from '@/shared/api';
import { errorText } from '@/shared/lib';
import { Badge, Button, Card, ErrorNote, Spinner } from '@/shared/ui';
import { CycleWave } from '@/widgets/cycle-wave';

/**
 * A programme (task 035): what it is and for whom, its week — the sessions with their exercises
 * and sets × reps of the first variant — what the gym needs, and «Начать».
 */
export function ProgramPage({ slug }: { slug: string }) {
  const { t } = useTranslation();
  const program = useGetProgram(slug);

  if (program.error) return <ErrorNote>{errorText(t, program.error)}</ErrorNote>;
  if (!program.data) return <Spinner />;
  const p = program.data;
  const variant = p.variants[0] ?? '';

  return (
    <div className="flex flex-col gap-6">
      <Link to="/programs" className="body-sm text-ink-muted no-underline hover:text-ink">
        {t('programs.title')}
      </Link>
      <header className="flex flex-col gap-3">
        <h1 className="display m-0">{p.name}</h1>
        <ProgramBadges program={p} />
        {p.description && <p className="body m-0">{p.description}</p>}
        {p.fitsIf && (
          <p className="body-sm m-0 text-ink-muted">{t('programs.fitsIf', { text: p.fitsIf })}</p>
        )}
      </header>

      {p.cycle.length > 0 && (
        <CycleWave
          weeks={p.cycle}
          weeksPerBlock={p.weeksPerBlock}
          label={t('programs.cycleLabel', { name: p.name })}
        />
      )}

      <section className="flex flex-col gap-3" aria-labelledby="program-week">
        <div className="flex flex-col gap-1">
          <h2 id="program-week" className="heading m-0">
            {t('programs.week')}
          </h2>
          <p className="body-sm m-0 text-ink-muted">{t('programs.weekHint')}</p>
        </div>
        {p.sessions.map((s) => (
          <Card key={s.id} tone="flat" className="flex flex-col gap-3">
            <h3 className="label m-0">{s.name}</h3>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {s.exercises.map((e) => (
                <li key={e.id} className="flex items-baseline justify-between gap-3">
                  <span className="body">{e.exercise.name}</span>
                  <span className="font-numeral tabular-nums shrink-0 text-sm text-ink-muted">
                    {setsReps(e.rules[variant] as SlotRule | undefined)}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </section>

      {p.equipment.length > 0 && (
        <section className="flex flex-col gap-2" aria-labelledby="program-equipment">
          <h2 id="program-equipment" className="heading m-0">
            {t('programs.equipment')}
          </h2>
          <div className="flex flex-wrap gap-2">
            {p.equipment.map((e) => (
              <Badge key={e}>{t(`catalog.equipment.${e}`)}</Badge>
            ))}
          </div>
        </section>
      )}

      <div className="sticky bottom-[calc(var(--nav-h)+var(--space-3))] z-20 -mx-2 rounded-xl bg-glass p-2 shadow-lg [-webkit-backdrop-filter:var(--glass-blur)] [backdrop-filter:var(--glass-blur)] md:bottom-4">
        <Button asChild variant="primary" size="lg" block>
          <Link to="/programs/$slug/start" params={{ slug: p.slug }}>
            {t('programs.startCta')}
          </Link>
        </Button>
      </div>
    </div>
  );
}
