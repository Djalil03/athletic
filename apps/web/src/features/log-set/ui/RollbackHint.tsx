import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useDecideRollback, type SlotLoadDto } from '@/shared/api';
import { errorText } from '@/shared/lib';
import { Button, Card, ErrorNote } from '@/shared/ui';

interface Props {
  slotId: string;
  /** Formatted, with "+" for added weight. */
  kg: string;
  /** The bottom of the range that did not come. */
  repsMin: number;
  /** Two misses offer it in double progression, three in linear. */
  rule: 'double' | 'linear';
  /** The slot's weight after the answer: the sets not ticked yet take it. */
  onDecided: (load: SlotLoadDto) => void;
}

/**
 * «Две тренировки не выходит 8. Снизить до 35 кг?» (task 036, SPEC programs decision 2): the weight
 * never drops by itself; the athlete answers and the plan follows (POST /me/slot-loads/:id/rollback).
 */
export function RollbackHint({ slotId, kg, repsMin, rule, onDecided }: Props) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const decide = useDecideRollback();
  const answer = async (accept: boolean) => {
    const load = await decide.mutateAsync({ slotId, data: { accept } }).catch(() => null);
    if (!load) return;
    onDecided(load);
    // Today and the open session: the plan line and «ниже плана» follow the new weight.
    await qc.invalidateQueries({
      predicate: (q) => String(q.queryKey[0]).startsWith('/api/me/today'),
    });
  };
  return (
    <Card tone="flat" className="flex flex-col gap-3">
      <p className="body m-0">{t(`today.rollback.${rule}`, { n: repsMin, kg })}</p>
      {decide.error ? <ErrorNote>{errorText(t, decide.error)}</ErrorNote> : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" loading={decide.isPending} onClick={() => void answer(true)}>
          {t('today.rollbackAccept')}
        </Button>
        <Button variant="ghost" disabled={decide.isPending} onClick={() => void answer(false)}>
          {t('today.rollbackKeep')}
        </Button>
      </div>
    </Card>
  );
}
