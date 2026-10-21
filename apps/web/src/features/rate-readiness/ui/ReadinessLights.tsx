import { READINESS_VALUES, type Readiness } from '@athletic/core';
import { RadioGroup } from 'radix-ui';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib';

const LAMP: Record<Readiness, string> = {
  green: '[--lamp:var(--ready-good)]',
  orange: '[--lamp:var(--ready-mid)]',
  red: '[--lamp:var(--ready-low)]',
};

/**
 * Three lamps, one tap before the session: the chosen one lights up, the others dim. Values are
 * the API's (workouts.readiness); for now they are only recorded and do not change the plan.
 */
export function ReadinessLights({
  value,
  onChange,
}: {
  value: Readiness | null;
  onChange: (value: Readiness) => void;
}) {
  const { t } = useTranslation();
  const question = useId();
  return (
    <div className="flex flex-col gap-4">
      <h2 id={question} className="heading">
        {t('today.readinessQuestion')}
      </h2>
      <RadioGroup.Root
        aria-labelledby={question}
        value={value ?? ''}
        onValueChange={(v) => onChange(v as Readiness)}
        orientation="horizontal"
        className="grid grid-cols-3 gap-3"
      >
        {READINESS_VALUES.map((r) => {
          const on = value === r;
          return (
            <RadioGroup.Item
              key={r}
              value={r}
              className={cn(
                'group flex cursor-pointer flex-col items-center gap-3 rounded-lg py-3',
                LAMP[r],
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'block size-[72px] rounded-pill transition-[transform,opacity,box-shadow] duration-(--duration-base) ease-[cubic-bezier(0.3,1.5,0.5,1)]',
                  // design-exception: the lamp's glass highlight and inner shade are white / black light, not colours of the palette
                  '[background:radial-gradient(circle_at_35%_30%,rgba(255,255,255,0.55),rgba(255,255,255,0)_42%),var(--lamp)]',
                  on
                    ? // design-exception: inner shade of the lit lamp
                      'scale-[1.08] shadow-[inset_0_-6px_14px_rgba(0,0,0,0.18),0_0_0_4px_var(--bg),0_0_0_6px_var(--lamp),0_12px_44px_-2px_var(--lamp)]'
                    : // design-exception: inner shade of an unlit lamp
                      'shadow-[inset_0_-6px_14px_rgba(0,0,0,0.22),var(--shadow-sm)]',
                  value !== null && !on && 'scale-[0.88] opacity-[0.22]',
                )}
              />
              <span className={cn('body-sm', on ? 'font-semibold text-ink' : 'text-ink-muted')}>
                {t(`today.ready.${r}`)}
              </span>
            </RadioGroup.Item>
          );
        })}
      </RadioGroup.Root>
      <p className="caption text-ink-muted">{t('today.readinessHint')}</p>
    </div>
  );
}
