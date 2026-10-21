import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  getGetCycleReviewQueryKey,
  getGetTodayQueryKey,
  getListWorkoutsQueryKey,
  useAdvanceWeek,
  type WeekDto,
} from '@/shared/api';
import { errorText } from '@/shared/lib';
import { Button, ErrorNote, Sheet, toast } from '@/shared/ui';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  week: WeekDto;
  weeksPerBlock: number;
}

/**
 * "Следующая неделя" (task 019, SPEC notebook N2): what is not done yet becomes a skip and the
 * next week opens. If that closes a block, the wave review comes next.
 */
export function AdvanceWeekSheet({ open, onOpenChange, week, weeksPerBlock }: Props) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const advance = useAdvanceWeek();
  const left = week.items.filter((i) => i.status === 'todo').map((i) => i.name);
  // The number of the week it moves to, inside its block (1-based).
  const nextWeek = ((week.week + 1) % weeksPerBlock) + 1;

  const go = async () => {
    const res = await advance
      .mutateAsync({ data: { block: week.block, week: week.week } })
      .catch(() => null);
    if (!res) return;
    await Promise.all(
      [getGetTodayQueryKey(), getListWorkoutsQueryKey(), getGetCycleReviewQueryKey()].map(
        (queryKey) => qc.invalidateQueries({ queryKey }),
      ),
    );
    onOpenChange(false);
    toast(t('week.moved', { w: res.userProgram.position.week + 1 }));
    // A block closed: its wave review waits (or, without one, Today shows the new block).
    if (res.userProgram.position.block > week.block) await navigate({ to: '/review' });
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) advance.reset();
        onOpenChange(next);
      }}
      title={t('week.advance')}
      closeLabel={t('week.close')}
      footer={
        <div className="flex flex-col gap-2">
          {advance.error ? <ErrorNote>{errorText(t, advance.error)}</ErrorNote> : null}
          <Button
            variant="primary"
            size="lg"
            block
            onClick={() => void go()}
            loading={advance.isPending}
            loadingText={t('today.saving')}
          >
            {t('week.go')}
          </Button>
          <Button variant="ghost" block onClick={() => onOpenChange(false)}>
            {t('week.cancel')}
          </Button>
        </div>
      }
    >
      <p className="body m-0">{t('week.confirm', { list: left.join(', '), w: nextWeek })}</p>
    </Sheet>
  );
}
