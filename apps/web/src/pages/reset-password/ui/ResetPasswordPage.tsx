import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { ResetPasswordForm } from '@/features/auth';
import { LanguageSelect } from '@/features/select-language';
import { Button, Logo } from '@/shared/ui';

/** /reset/:token (task 064): outside the app frame — whoever has the link has no session. */
export function ResetPasswordPage({ token }: { token: string }) {
  const { t } = useTranslation();
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 px-4 py-6">
      <div className="flex items-center justify-between gap-4">
        <Logo variant="wordmark" />
        <LanguageSelect />
      </div>
      <div className="flex flex-col gap-3">
        <h1 className="title m-0">{t('reset.title')}</h1>
        <p className="body m-0 text-ink-muted">{t('reset.text')}</p>
      </div>
      <ResetPasswordForm token={token} />
      <Button asChild variant="ghost" size="lg" block>
        <Link to="/login">{t('reset.toLogin')}</Link>
      </Button>
    </div>
  );
}
