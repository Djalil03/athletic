import { Navigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { DecideReview } from '@/features/decide-review';
import { useGetCycleReview } from '@/shared/api';
import { errorText } from '@/shared/lib';
import { Button, Card, ErrorNote } from '@/shared/ui';
import { CycleWave } from '@/widgets/cycle-wave';

/** The wave review after a block (task 011): how it went and the increment for the next one. */
export function CycleReviewPage() {
  const { t } = useTranslation();
  const review = useGetCycleReview();

  if (review.error) {
    return (
      <div className="flex flex-col items-start gap-4">
        <ErrorNote>{errorText(t, review.error)}</ErrorNote>
        <Button variant="secondary" onClick={() => void review.refetch()}>
          {t('review.retry')}
        </Button>
      </div>
    );
  }
  if (review.isPending) return <Skeleton />;
  // Nothing waits (decided elsewhere, or closed by a logged session): back to Today.
  if (!review.data) return <Navigate to="/" />;

  const r = review.data;
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4">
        <h1 className="display m-0">{t('review.blockDone', { n: r.block + 1 })}</h1>
        <Card tone="flat">
          <CycleWave
            weeks={r.cycle}
            weeksPerBlock={r.weeksPerBlock}
            current={(r.block + 1) * r.weeksPerBlock}
            label={t('cycle.label', { weeks: r.cycle.length })}
          />
        </Card>
      </header>
      <DecideReview review={r} />
    </div>
  );
}

/** Card shapes while the review loads. */
function Skeleton() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-6" role="status" aria-label={t('common.loading')}>
      <div className="h-12 w-3/4 rounded-md bg-surface-sunken motion-safe:animate-pulse" />
      {[0, 1].map((i) => (
        <Card key={i} tone="raised" className="flex flex-col gap-4">
          <div className="h-6 w-1/2 rounded-md bg-surface-sunken motion-safe:animate-pulse" />
          <div className="h-8 w-full rounded-md bg-surface-sunken motion-safe:animate-pulse" />
          <div className="h-12 w-full rounded-md bg-surface-sunken motion-safe:animate-pulse" />
        </Card>
      ))}
    </div>
  );
}
