import { useTranslation } from 'react-i18next';

/** Placeholder until the admin area lands (task 002). */
export function AdminPage() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3">
      <h1 className="font-display text-4xl font-bold">{t('admin.title')}</h1>
      <p className="text-lg">{t('admin.soon')}</p>
      <p className="max-w-prose text-dust">{t('admin.soonHint')}</p>
    </div>
  );
}
