import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useGetProgram, type ProgramSummaryDto } from '@/shared/api';
import { Badge, Button, Card } from '@/shared/ui';
import { CycleWave } from '@/widgets/cycle-wave';

/**
 * A programme: level, sessions a week, name, description, its cycle wave, the variants and the
 * way to start. The wave comes with the detail (the start screen reuses that cached request).
 */
export function ProgramCard({ program: p }: { program: ProgramSummaryDto }) {
  const { t } = useTranslation();
  const detail = useGetProgram(p.slug);
  return (
    <Card tone="raised" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge tone={p.tier === 'author' ? 'accent' : 'neutral'}>
          {t(`programs.tierOne.${p.tier}`)}
        </Badge>
        <span className="body-sm text-ink-muted">
          {t('programs.sessionsPerWeek', { n: p.sessionsPerWeek })}
        </span>
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="title m-0">{p.name}</h2>
        {p.description && <p className="body m-0 text-ink-muted">{p.description}</p>}
      </div>
      {detail.data && (
        <CycleWave
          weeks={detail.data.cycle}
          weeksPerBlock={p.weeksPerBlock}
          label={t('programs.cycleLabel', { name: p.name })}
        />
      )}
      {p.variants.length > 0 && (
        <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0">
          {p.variants.map((v) => (
            <li key={v} className="flex flex-col gap-1 rounded-lg bg-surface-sunken p-4">
              <span className="label">{t(`programs.variant.${v}`, { defaultValue: v })}</span>
              <span className="body-sm text-ink-muted">
                {t(`programs.variantShort.${v}`, { defaultValue: '' })}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Button asChild variant="primary" size="lg" block>
        <Link to="/programs/$slug/start" params={{ slug: p.slug }}>
          {t('programs.startCta')}
        </Link>
      </Button>
    </Card>
  );
}
