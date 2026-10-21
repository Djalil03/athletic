import { useTranslation } from 'react-i18next';
import { PHASE_COLOR, phaseOf } from '@/entities/cycle';

interface Props {
  variant: string;
  block: number;
  week: number;
  blocks: number;
  weeksPerBlock: number;
}

/**
 * The whole macrocycle at a glance: one plate per week, coloured by phase,
 * filled when done, the current week enlarged.
 */
export function CycleStrip({ variant, block, week, blocks, weeksPerBlock }: Props) {
  const { t } = useTranslation();
  const current = phaseOf(variant, block, week, weeksPerBlock);

  return (
    <section aria-label={t('today.block', { n: block + 1 })} className="flex flex-col gap-3">
      <div className="-mx-1 flex items-end gap-4 overflow-x-auto px-2 pt-2 pb-1">
        {Array.from({ length: blocks }, (_, b) => (
          <div key={b} className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5">
              {Array.from({ length: weeksPerBlock }, (_, w) => {
                const done = b < block || (b === block && w < week);
                const now = b === block && w === week;
                const color = PHASE_COLOR[phaseOf(variant, b, w, weeksPerBlock)];
                return (
                  <span
                    key={w}
                    aria-current={now ? 'step' : undefined}
                    className={`block rounded-full transition-all ${now ? 'size-7 ring-2 ring-chalk ring-offset-2 ring-offset-floor' : 'size-4'}`}
                    style={{
                      background: done || now ? color : 'transparent',
                      border: `2px solid ${color}`,
                      opacity: done ? 0.55 : 1,
                    }}
                  />
                );
              })}
            </div>
            <span className={`text-xs ${b === block ? 'text-chalk' : 'text-dust'}`}>
              {t('today.block', { n: b + 1 })}
            </span>
          </div>
        ))}
      </div>
      <p className="flex flex-wrap items-baseline gap-x-3 text-sm">
        <span style={{ color: PHASE_COLOR[current] }} className="font-semibold">
          {t(`phase.${current}`)}
        </span>
        <span className="text-dust">{t('today.week', { n: week + 1, total: weeksPerBlock })}</span>
      </p>
    </section>
  );
}
