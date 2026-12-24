import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Button, Logo } from '@/shared/ui';

/** An address the app does not know (task 062): the way back, in the app's own words. */
export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-6 px-4 py-10">
      <Logo variant="wordmark" />
      <div className="flex flex-col gap-2">
        <h1 className="display m-0">{t('notFound.title')}</h1>
        <p className="body m-0 text-ink-muted">{t('notFound.text')}</p>
      </div>
      <Button asChild variant="primary" size="lg">
        <Link to="/">{t('notFound.home')}</Link>
      </Button>
    </main>
  );
}
