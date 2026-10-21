import type { Readiness } from '@athletic/core';
import { READINESS_VALUES } from '@athletic/core';
import { useTranslation } from 'react-i18next';

const COLOR: Record<Readiness, string> = {
  green: 'var(--color-plate-green)',
  orange: 'var(--color-ready-orange)',
  red: 'var(--color-plate-red)',
};

/** Three lights. One tap before the session; the chosen one glows. */
export function ReadinessPicker({
  value,
  onChange,
}: {
  value: Readiness | null;
  onChange: (r: Readiness) => void;
}) {
  const { t } = useTranslation();
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="font-display text-lg font-semibold">{t('today.readinessQuestion')}</legend>
      <div className="grid grid-cols-3 gap-3 pt-3">
        {READINESS_VALUES.map((r) => {
          const selected = value === r;
          return (
            <label
              key={r}
              className="group flex cursor-pointer flex-col items-center gap-2 rounded-2xl py-3 has-focus-visible:outline-2 has-focus-visible:outline-chalk"
            >
              <input
                type="radio"
                name="readiness"
                value={r}
                checked={selected}
                onChange={() => onChange(r)}
                className="sr-only"
              />
              <span
                aria-hidden
                className="block size-16 rounded-full transition-all duration-200 sm:size-20"
                style={{
                  background: COLOR[r],
                  opacity: value === null || selected ? 1 : 0.25,
                  boxShadow: selected
                    ? `0 0 0 4px var(--color-floor), 0 0 0 6px ${COLOR[r]}, 0 0 36px ${COLOR[r]}`
                    : 'none',
                  transform: selected ? 'scale(1.06)' : 'scale(1)',
                }}
              />
              <span className={`text-sm ${selected ? 'text-chalk font-semibold' : 'text-dust'}`}>
                {t(`today.ready.${r}`)}
              </span>
            </label>
          );
        })}
      </div>
      <p className="text-xs text-dust">{t('today.readinessHint')}</p>
    </fieldset>
  );
}
