import { useTranslation } from 'react-i18next';
import { Button, Card } from '@/shared/ui';

/** "Продолжить тренировку?" — the draft kept on the device, or a clean start. */
export function ResumeDraftCard({
  onContinue,
  onRestart,
}: {
  onContinue: () => void;
  onRestart: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Card tone="raised" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="title m-0">{t('notebook.resume')}</h2>
        <p className="body m-0 text-ink-muted">{t('notebook.resumeHint')}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" size="lg" onClick={onContinue} autoFocus>
          {t('notebook.continue')}
        </Button>
        <Button variant="ghost" size="lg" onClick={onRestart}>
          {t('notebook.restart')}
        </Button>
      </div>
    </Card>
  );
}
