import { useTranslation } from 'react-i18next';
import { Button, Card } from '@/shared/ui';

/**
 * "Продолжить тренировку?" — the draft kept on the device, or a clean start. A draft begun on an
 * earlier day asks «Продолжить вчерашнюю?» with «Сбросить» (SPEC app-v2 7, task 051).
 */
export function ResumeDraftCard({
  onContinue,
  onRestart,
  yesterday = false,
}: {
  onContinue: () => void;
  onRestart: () => void;
  yesterday?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Card tone="raised" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="title m-0">
          {yesterday ? t('notebook.resumeYesterday') : t('notebook.resume')}
        </h2>
        <p className="body m-0 text-ink-muted">{t('notebook.resumeHint')}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" size="lg" onClick={onContinue} autoFocus>
          {t('notebook.continue')}
        </Button>
        <Button variant="ghost" size="lg" onClick={onRestart}>
          {yesterday ? t('notebook.drop') : t('notebook.restart')}
        </Button>
      </div>
    </Card>
  );
}
