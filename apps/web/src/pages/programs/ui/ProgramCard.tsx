import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useGetProgram, type ProgramSummaryDto } from '@/shared/api';
import { ProgramBadges } from '@/entities/program';
import { Card } from '@/shared/ui';
import { CycleWave } from '@/widgets/cycle-wave';

/**
 * A programme in the catalogue: name, badges, «подходит, если…» in one line, and its week — the
 * wave for a programme with a cycle, the sessions as chips otherwise. The whole card opens it.
 */
export function ProgramCard({ program: p }: { program: ProgramSummaryDto }) {
  const { t } = useTranslation();
  const detail = useGetProgram(p.slug);
  const cycle = detail.data?.cycle ?? [];
  return (
    <Link
      to="/programs/$slug"
      params={{ slug: p.slug }}
      className="block rounded-3xl text-ink no-underline"
      aria-label={p.name}
    >
      <Card tone="raised" className="flex flex-col gap-4">
        <div className="flex flex-col gap-3">
          <h2 className="title m-0">{p.name}</h2>
          <ProgramBadges program={p} />
        </div>
        {p.fitsIf && (
          <p className="body-sm m-0 truncate text-ink-muted">
            {t('programs.fitsIf', { text: p.fitsIf })}
          </p>
        )}
        {cycle.length > 0 ? (
          <CycleWave
            weeks={cycle}
            weeksPerBlock={p.weeksPerBlock}
            label={t('programs.cycleLabel', { name: p.name })}
          />
        ) : (
          detail.data && (
            <ul
              className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0"
              aria-label={t('programs.week')}
            >
              {detail.data.sessions.map((s, i) => (
                <li key={s.id} className="flex items-center gap-1.5">
                  {i > 0 && (
                    <span aria-hidden className="text-ink-muted">
                      ·
                    </span>
                  )}
                  <span className="rounded-pill bg-surface-sunken px-3 py-1 text-sm">{s.name}</span>
                </li>
              ))}
            </ul>
          )
        )}
      </Card>
    </Link>
  );
}
