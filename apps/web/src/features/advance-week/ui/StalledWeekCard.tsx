import { useTranslation } from 'react-i18next';
import { Button, Card } from '@/shared/ui';

/** "Неделя затянулась" (SPEC notebook N3): move on, or hide it until tomorrow. */
export function StalledWeekCard({
  days,
  onAdvance,
  onLater,
}: {
  /** Days since the week's first workout. */
  days: number;
  onAdvance: () => void;
  onLater: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Card tone="flat" className="flex flex-col gap-3">
      <p className="body m-0">{t('week.stalled', { count: days })}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onAdvance}>
          {t('week.go')}
        </Button>
        <Button variant="ghost" onClick={onLater}>
          {t('week.later')}
        </Button>
      </div>
    </Card>
  );
}
