import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ProgramVersionCard } from '@/features/program-version';
import { useListPrograms, type ProgramSummaryDto } from '@/shared/api';
import { errorText } from '@/shared/lib';
import { ErrorNote, SegmentedControl, Spinner } from '@/shared/ui';
import { ProgramCard } from './ProgramCard';

type Tier = ProgramSummaryDto['tier'];
const TIERS: Tier[] = ['author', 'base', 'custom'];

export function ProgramsPage() {
  const { t } = useTranslation();
  const programs = useListPrograms();
  const [picked, setPicked] = useState<Tier | null>(null);

  if (programs.error) return <ErrorNote>{errorText(t, programs.error)}</ErrorNote>;
  if (!programs.data) return <Spinner />;

  // Only the levels that have programmes.
  const tiers = TIERS.filter((tier) => programs.data.some((p) => p.tier === tier));
  const tier = picked && tiers.includes(picked) ? picked : tiers[0];
  const list = programs.data.filter((p) => p.tier === tier);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="display m-0">{t('programs.title')}</h1>
      {/* The running programme as the athlete changed it, if they did (021). */}
      <ProgramVersionCard />
      {tiers.length > 1 && tier && (
        <SegmentedControl
          label={t('programs.tiers')}
          value={tier}
          onChange={setPicked}
          options={tiers.map((value) => ({ value, label: t(`programs.tier.${value}`) }))}
        />
      )}
      {list.map((p) => (
        <ProgramCard key={p.id} program={p} />
      ))}
    </div>
  );
}
