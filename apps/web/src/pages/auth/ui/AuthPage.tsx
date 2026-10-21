import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { AuthForm } from '@/features/auth';
import { LanguageSelect } from '@/features/select-language';
import { Logo } from '@/shared/ui';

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
  return (
    <div className="mx-auto grid min-h-dvh max-w-5xl items-center gap-10 px-4 py-8 sm:px-6 md:grid-cols-[1.1fr_1fr]">
      <section className="flex flex-col gap-8">
        <div className="flex items-center justify-between">
          <Logo variant="wordmark" />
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
        <AuthForm mode={mode} />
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
