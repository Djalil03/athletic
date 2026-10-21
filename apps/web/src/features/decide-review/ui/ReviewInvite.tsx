import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Button, Card } from '@/shared/ui';

/** Today after a block: the review waits — go to it, or train first ("later"). */
export function ReviewInvite({ block, onLater }: { block: number; onLater: () => void }) {
  const { t } = useTranslation();
  return (
    <Card tone="raised" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="title m-0">{t('review.blockDone', { n: block })}</h1>
        <p className="body m-0 text-ink-muted">{t('review.todayHint')}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="primary" size="lg">
          <Link to="/review">{t('review.summarize')}</Link>
        </Button>
        <Button variant="ghost" size="lg" onClick={onLater}>
          {t('review.later')}
        </Button>
      </div>
    </Card>
  );
}
