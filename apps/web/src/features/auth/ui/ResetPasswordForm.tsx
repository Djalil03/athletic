import { useNavigate } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { sessionStore } from '@/entities/session';
import { useReset } from '@/shared/api';
import { errorText } from '@/shared/lib';
import { Button, ErrorNote, TextField, toast } from '@/shared/ui';

const MIN_LENGTH = 8;

/**
 * The page of «Ссылка для нового пароля» (task 064): a new password, once; then the sign-in
 * screen — the sessions the user had are ended by the server.
 */
export function ResetPasswordForm({ token }: { token: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const reset = useReset();
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < MIN_LENGTH) {
      setProblem(t('validation.tooShort', { name: t('reset.password'), min: MIN_LENGTH }));
      return;
    }
    setProblem(null);
    const done = await reset
      .mutateAsync({ data: { token, password } })
      .then(() => true)
      .catch(() => false);
    if (!done) return;
    // This browser may hold the session of someone else, or an old one of the same user.
    sessionStore.set(null);
    toast(t('reset.done'));
    await navigate({ to: '/login' });
  };

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-4">
      <TextField
        label={t('reset.password')}
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={problem ?? undefined}
        hint={t('auth.passwordHint')}
        autoComplete="new-password"
        autoFocus
      />
      {reset.isError ? <ErrorNote>{errorText(t, reset.error)}</ErrorNote> : null}
      <Button type="submit" variant="primary" size="lg" block loading={reset.isPending}>
        {t('reset.submit')}
      </Button>
    </form>
  );
}
