import { useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { getGetTodayQueryKey, type WorkoutResultDto } from '@/shared/api';
import { kg } from '@/shared/lib';
import { LegacyButton } from '@/shared/ui';

/** After logging: what happened to each lift's 1RM. The one orchestrated motion moment of the app. */
export function WorkoutResult({
  result,
  names,
  onDone,
}: {
  result: WorkoutResultDto;
  names: Record<string, string>;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const done = async () => {
    await qc.invalidateQueries({ queryKey: getGetTodayQueryKey() });
    onDone();
  };
  const tone: Record<string, string> = {
    complete: 'var(--color-plate-green)',
    nearMiss: 'var(--color-plate-yellow)',
    miss: 'var(--color-plate-red)',
    firstSession: 'var(--color-plate-blue)',
  };

  return (
    <section className="flex flex-col gap-6 py-4">
      <h1 className="font-display text-4xl font-bold">{t('result.title')}</h1>
      <ol className="flex flex-col gap-3">
        <AnimatePresence>
          {result.results.map((r, i) => (
            <motion.li
              key={r.exerciseId}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 * i, duration: 0.28 }}
              className="flex flex-col gap-3 rounded-3xl bg-mat p-5"
              style={{ borderLeft: `6px solid ${tone[r.outcome]}` }}
            >
              <p className="font-semibold">{names[r.exerciseId] ?? ''}</p>
              <p className="text-sm text-dust">{t(`result.${r.outcome}`)}</p>
              {r.oneRepMaxAfter !== null && r.oneRepMaxAfter !== undefined && (
                <p className="flex items-baseline gap-3">
                  <span className="text-sm text-dust">{t('result.oneRepMax')}</span>
                  {r.oneRepMaxBefore !== null &&
                    r.oneRepMaxBefore !== undefined &&
                    r.oneRepMaxBefore !== r.oneRepMaxAfter && (
                      <span className="numeral text-xl text-dust line-through decoration-1">
                        {kg(r.oneRepMaxBefore)}
                      </span>
                    )}
                  <span className="numeral text-3xl font-bold" style={{ color: tone[r.outcome] }}>
                    {kg(r.oneRepMaxAfter)}
                  </span>
                  <span className="text-sm text-dust">{t('today.kg')}</span>
                </p>
              )}
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
      <LegacyButton onClick={done}>{t('result.done')}</LegacyButton>
    </section>
  );
}
