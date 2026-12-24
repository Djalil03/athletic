import { useTranslation } from 'react-i18next';
import { useSession } from '@/entities/session';
import { DeleteAccount } from './DeleteAccount';
import { NameForm } from './NameForm';
import { PasswordForm } from './PasswordForm';
import { Card } from '@/shared/ui';

/** «Аккаунт» (task 064): the name, the password, deleting the account. */
export function AccountPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (!session) return null;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="title m-0">{t('account.title')}</h1>
        <p className="body-sm m-0 text-ink-muted">{session.user.email}</p>
      </div>
      <Card className="flex flex-col gap-4">
        <h2 className="heading m-0">{t('account.nameTitle')}</h2>
        <NameForm name={session.user.displayName} />
      </Card>
      <Card className="flex flex-col gap-4">
        <h2 className="heading m-0">{t('account.passwordTitle')}</h2>
        <PasswordForm />
      </Card>
      <Card className="flex flex-col gap-4">
        <h2 className="heading m-0">{t('account.deleteTitle')}</h2>
        <DeleteAccount />
      </Card>
    </div>
  );
}
