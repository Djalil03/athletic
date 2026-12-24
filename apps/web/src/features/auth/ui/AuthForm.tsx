import { useNavigate } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { sessionStore } from '@/entities/session';
import { useGetRegistration, useLogin, useRegister } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { errorText, validationErrorsOf } from '@/shared/lib';
import { Button, ErrorNote, TextField } from '@/shared/ui';

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  // REGISTRATION_CODE on the server (task 059): the field shows only when a code is asked for.
  const rules = useGetRegistration({ query: { enabled: mode === 'register' } });
  const codeRequired = mode === 'register' && rules.data?.codeRequired === true;
  const login = useLogin();
  const register = useRegister();
  const pending = login.isPending || register.isPending;
  const error = login.error ?? register.error;

  const [nameProblem, setNameProblem] = useState<string | null>(null);
  const fields = validationErrorsOf(t, error);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    // A name of spaces is no name (task 062); what is sent is trimmed.
    if (mode === 'register' && displayName.trim() === '') {
      setNameProblem(t('validation.required', { name: t('validation.field.displayName') }));
      return;
    }
    setNameProblem(null);
    const res =
      mode === 'login'
        ? await login.mutateAsync({ data: { email, password } }).catch(() => null)
        : await register
            .mutateAsync({
              data: {
                email,
                password,
                displayName: displayName.trim(),
                locale: currentLocale(),
                ...(codeRequired ? { inviteCode: inviteCode.trim() } : {}),
              },
            })
            .catch(() => null);
    if (!res) return;
    sessionStore.set(sessionStore.fromResponse(res));
    await navigate({ to: '/' });
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {mode === 'register' && (
        <TextField
          label={t('auth.name')}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          error={nameProblem ?? fields?.displayName}
          required
          autoComplete="given-name"
        />
      )}
      <TextField
        label={t('auth.email')}
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={fields?.email}
        required
        autoComplete="email"
      />
      <TextField
        label={t('auth.password')}
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={fields?.password}
        required
        minLength={mode === 'register' ? 8 : undefined}
        hint={mode === 'register' ? t('auth.passwordHint') : undefined}
        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
      />
      {codeRequired && (
        <TextField
          label={t('auth.inviteCode')}
          value={inviteCode}
          onChange={(e) => setInviteCode(e.target.value)}
          required
          autoComplete="off"
          hint={t('auth.inviteCodeHint')}
        />
      )}
      {error && !fields ? <ErrorNote>{errorText(t, error)}</ErrorNote> : null}
      <Button type="submit" variant="primary" size="lg" block loading={pending} className="mt-2">
        {mode === 'login' ? t('auth.signIn') : t('auth.signUp')}
      </Button>
    </form>
  );
}
