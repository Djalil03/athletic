import { useTranslation } from 'react-i18next';
import { Button, Card } from '@/shared/ui';

/** "Heavy today? Lower to 22,5 kg for the remaining sets": the athlete's call, never automatic. */
export function LowerHint({
  kg,
  onLower,
  onDismiss,
}: {
  /** Formatted, with "+" for added weight. */
  kg: string;
  onLower: () => void;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Card tone="flat" className="flex flex-col gap-3">
      <p className="body m-0">{t('today.lowerHint', { kg })}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onLower}>
          {t('today.lower')}
        </Button>
        <Button variant="ghost" onClick={onDismiss}>
          {t('today.notNow')}
        </Button>
      </div>
    </Card>
  );
}
