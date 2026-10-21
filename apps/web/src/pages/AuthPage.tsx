import { Link, useNavigate } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useLogin, useRegister } from '../api/generated/auth/auth';
import { auth } from '../api/http';
import { Button, ErrorNote, Field } from '../components/ui';
import { LanguageSelect, Logo } from '../components/Shell';
import { currentLocale } from '../i18n';
import { errorText } from '../lib/errors';

/** One strength block drawn as plates on a bar: heights follow the rep wave, colours the phase. */
function WaveOfPlates() {
  const plates = [
    { h: 200, c: 'var(--color-plate-blue)' },
    { h: 200, c: 'var(--color-plate-blue)' },
    { h: 168, c: 'var(--color-plate-yellow)' },
    { h: 136, c: 'var(--color-plate-red)' },
    { h: 96, c: 'var(--color-plate-green)' },
  ];
  return (
    <svg viewBox="0 0 320 220" className="w-full max-w-sm" aria-hidden>
      <rect x="0" y="104" width="320" height="12" rx="6" fill="var(--color-rail)" />
      {plates.map((p, i) => (
        <rect
          key={i}
          x={40 + i * 52}
          y={110 - p.h / 2}
          width="36"
          height={p.h}
          rx="10"
          fill={p.c}
        />
      ))}
      <rect x="292" y="92" width="14" height="36" rx="4" fill="var(--color-dust)" />
    </svg>
  );
}

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const login = useLogin();
  const register = useRegister();
  const pending = login.isPending || register.isPending;
  const error = login.error ?? register.error;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const res =
      mode === 'login'
        ? await login.mutateAsync({ data: { email, password } }).catch(() => null)
        : await register
            .mutateAsync({ data: { email, password, displayName, locale: currentLocale() } })
            .catch(() => null);
    if (!res) return;
    auth.set(auth.fromResponse(res));
    await navigate({ to: '/' });
  };

  return (
    <div className="mx-auto grid min-h-dvh max-w-5xl items-center gap-10 px-4 py-8 sm:px-6 md:grid-cols-[1.1fr_1fr]">
      <section className="flex flex-col gap-8">
        <div className="flex items-center justify-between">
          <Logo />
          <span className="md:hidden">
            <LanguageSelect />
          </span>
        </div>
        <WaveOfPlates />
        <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">
          {t('auth.tagline')}
        </h1>
      </section>

      <section className="flex flex-col gap-6 rounded-3xl bg-mat p-6 sm:p-8">
        <div className="hidden justify-end md:flex">
          <LanguageSelect />
        </div>
        <h2 className="font-display text-2xl font-semibold">
          {mode === 'login' ? t('auth.signIn') : t('auth.signUp')}
        </h2>
        <form onSubmit={submit} className="flex flex-col gap-4">
          {mode === 'register' && (
            <Field
              label={t('auth.name')}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
              autoComplete="given-name"
            />
          )}
          <Field
            label={t('auth.email')}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
          <Field
            label={t('auth.password')}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={mode === 'register' ? 8 : undefined}
            hint={mode === 'register' ? t('auth.passwordHint') : undefined}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          />
          {error ? <ErrorNote>{errorText(t, error)}</ErrorNote> : null}
          <Button type="submit" disabled={pending} className="mt-2">
            {mode === 'login' ? t('auth.signIn') : t('auth.signUp')}
          </Button>
        </form>
        <p className="text-sm text-dust">
          {mode === 'login' ? t('auth.noAccount') : t('auth.haveAccount')}{' '}
          <Link
            to={mode === 'login' ? '/register' : '/login'}
            className="text-chalk underline underline-offset-4"
          >
            {mode === 'login' ? t('auth.signUp') : t('auth.signIn')}
          </Link>
        </p>
      </section>
    </div>
  );
}
