import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useListPrograms } from '../api/generated/catalog/catalog';
import type { ProgramSummaryDto } from '../api/generated/model';
import { ErrorNote, Spinner } from '../components/ui';
import { errorText } from '../lib/errors';

const TIERS: ProgramSummaryDto['tier'][] = ['author', 'base', 'custom'];

export function ProgramsPage() {
  const { t } = useTranslation();
  const programs = useListPrograms();

  if (programs.error) return <ErrorNote>{errorText(t, programs.error)}</ErrorNote>;
  if (!programs.data) return <Spinner />;

  return (
    <div className="flex flex-col gap-10">
      <h1 className="font-display text-4xl font-bold">{t('programs.title')}</h1>
      {TIERS.map((tier) => {
        const list = programs.data.filter((p) => p.tier === tier);
        if (list.length === 0) return null;
        return (
          <section key={tier} className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold text-dust">{t(`programs.tier.${tier}`)}</h2>
            {list.map((p) => (
              <Link
                key={p.id}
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
            ))}
          </section>
        );
      })}
    </div>
  );
}
