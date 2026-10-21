import { useTranslation } from 'react-i18next';

export function Spinner() {
  const { t } = useTranslation();
  return (
    <div className="flex justify-center py-16" role="status" aria-label={t('common.loading')}>
      <span className="size-8 rounded-pill border-2 border-line-strong border-t-ink motion-safe:animate-spin" />
    </div>
  );
}
