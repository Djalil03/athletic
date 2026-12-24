import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { sessionStore } from '@/entities/session';
import { useChangeMyPassword } from '@/shared/api';
import { errorText } from '@/shared/lib';
import { Button, ErrorNote, TextField, toast } from '@/shared/ui';

const MIN_LENGTH = 8;

/**
 * «Пароль»: the current one and a new one; the answer is a new session for this device — the
 * others are signed out by the server (task 064).
 */
export function PasswordForm() {
  const { t } = useTranslation();
  const change = useChangeMyPassword();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (next.length < MIN_LENGTH) {
      setProblem(t('validation.tooShort', { name: t('account.newPassword'), min: MIN_LENGTH }));
      return;
    }
    setProblem(null);
    const session = await change
      .mutateAsync({ data: { currentPassword: current, newPassword: next } })
      .catch(() => null);
    if (!session) return;
    sessionStore.set(sessionStore.fromResponse(session));
    setCurrent('');
    setNext('');
    toast(t('account.passwordChanged'));
  };

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-4">
      <TextField
        label={t('account.currentPassword')}
        type="password"
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
        autoComplete="current-password"
      />
      <TextField
        label={t('account.newPassword')}
        type="password"
        value={next}
        onChange={(e) => setNext(e.target.value)}
        error={problem ?? undefined}
        hint={t('account.newPasswordHint')}
        autoComplete="new-password"
      />
      {change.isError ? <ErrorNote>{errorText(t, change.error)}</ErrorNote> : null}
      <Button
        type="submit"
        variant="secondary"
        className="self-start"
        loading={change.isPending}
        disabled={!current || !next}
      >
        {t('account.passwordSave')}
      </Button>
    </form>
  );
}
