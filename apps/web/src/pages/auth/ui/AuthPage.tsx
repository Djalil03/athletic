import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { AuthForm } from '@/features/auth';
import { LanguageSelect } from '@/features/select-language';
import type { CycleWeekDto } from '@/shared/api';
import { Button, Logo } from '@/shared/ui';
import { CycleWave } from '@/widgets/cycle-wave';

/**
 * A decorative cycle for the hero: three strength blocks, the 80 / 84 / 89 / 60% wave, a little
 * higher each block. Illustration only; real waves come from the API.
 */
const EXAMPLE: CycleWeekDto[] = [0, 1, 2].flatMap((b) =>
  (
    [
      ['accumulation', 0.8],
      ['intensification', 0.84],
      ['realization', 0.89],
      ['deload', 0.6],
    ] as const
  ).map(([phase, percent]) => ({ phase, percent: percent + b * 0.015 })),
);

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { t } = useTranslation();
  return (
    <div className="mx-auto grid min-h-dvh max-w-5xl content-between gap-10 px-4 py-6 md:grid-cols-[1.1fr_1fr] md:content-center md:items-center md:gap-16 md:px-6">
      <section className="flex flex-col gap-8">
        <div className="flex items-center justify-between gap-4">
          <Logo variant="wordmark" />
          <LanguageSelect />
        </div>
        <CycleWave weeks={EXAMPLE} weeksPerBlock={4} current={5} label={t('auth.heroWave')} />
        <div className="flex flex-col gap-3">
          <h1 className="display m-0">{t('auth.heroTitle')}</h1>
          <p className="body m-0 text-ink-muted">{t('auth.heroText')}</p>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="sr-only">{mode === 'login' ? t('auth.signIn') : t('auth.signUp')}</h2>
        <AuthForm mode={mode} />
        {mode === 'login' && <p className="body-sm m-0 text-ink-muted">{t('auth.forgot')}</p>}
        <Button asChild variant="ghost" size="lg" block>
          <Link to={mode === 'login' ? '/register' : '/login'}>
            {mode === 'login' ? t('auth.signUp') : t('auth.signIn')}
          </Link>
        </Button>
      </section>
    </div>
  );
}
