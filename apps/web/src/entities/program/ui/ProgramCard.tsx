import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { ProgramSummaryDto } from '@/shared/api';

/** A programme in the list; opens its start screen. */
export function ProgramCard({ program: p }: { program: ProgramSummaryDto }) {
  const { t } = useTranslation();
  return (
    <Link
      to="/programs/$slug/start"
      params={{ slug: p.slug }}
      className="group flex flex-col gap-3 rounded-3xl bg-mat p-6 transition-colors hover:bg-mat-raised"
    >
      <h3 className="font-display text-2xl font-bold">{p.name}</h3>
      {p.description && <p className="max-w-prose text-dust">{p.description}</p>}
      <div className="flex flex-wrap gap-2 pt-1">
        {p.variants.map((v) => (
          <span key={v} className="rounded-full border border-rail px-3 py-1 text-sm">
            {t(`programs.variant.${v}`, { defaultValue: v })}
          </span>
        ))}
      </div>
      <p className="text-sm text-dust">
        {t('programs.sessionsPerWeek', { n: p.sessionsPerWeek })}
        <br />
        {t('programs.blocks', { n: p.blocks, w: p.weeksPerBlock })}
      </p>
    </Link>
  );
}
