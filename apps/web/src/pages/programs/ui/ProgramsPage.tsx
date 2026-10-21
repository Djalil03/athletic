import { useTranslation } from 'react-i18next';
import { ProgramCard } from '@/entities/program';
import { useListPrograms, type ProgramSummaryDto } from '@/shared/api';
import { errorText } from '@/shared/lib';
import { ErrorNote, Spinner } from '@/shared/ui';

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
              <ProgramCard key={p.id} program={p} />
            ))}
          </section>
        );
      })}
    </div>
  );
}
