import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { sessionStore } from '@/entities/session';
import { useDeleteMyAccount } from '@/shared/api';
import { errorText } from '@/shared/lib';
import { Button, ErrorNote, Sheet, TextField } from '@/shared/ui';

/**
 * «Удалить аккаунт»: the warning, the password, and all of it is gone at once (task 064) — the
 * workouts, the food, the weight, one's own exercises and foods. No second chance after this.
 */
export function DeleteAccount() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const remove = useDeleteMyAccount();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');

  const close = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setPassword('');
      remove.reset();
    }
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password) return;
    const done = await remove
      .mutateAsync({ data: { password } })
      .then(() => true)
      .catch(() => false);
    if (!done) return;
    // The tokens are of an account that is not there: the router sends to the sign-in screen.
    sessionStore.set(null);
    qc.clear();
  };

  return (
    <>
      <div className="flex flex-col gap-3">
        <p className="body-sm m-0 text-ink-muted">{t('account.deleteText')}</p>
        <Button variant="secondary" className="self-start" onClick={() => setOpen(true)}>
          {t('account.deleteButton')}
        </Button>
      </div>
      <Sheet
        open={open}
        onOpenChange={close}
        title={t('account.deleteTitle')}
        description={t('account.deleteWarning')}
        closeLabel={t('adminUi.cancel')}
      >
        <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-4">
          <TextField
            label={t('account.deletePassword')}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            autoFocus
          />
          {remove.isError ? <ErrorNote>{errorText(t, remove.error)}</ErrorNote> : null}
          <Button
            type="submit"
            variant="primary"
            size="lg"
            block
            loading={remove.isPending}
            disabled={!password}
          >
            {t('account.deleteConfirm')}
          </Button>
          <Button type="button" variant="ghost" block onClick={() => close(false)}>
            {t('adminUi.cancel')}
          </Button>
        </form>
      </Sheet>
    </>
  );
}
