import { useTranslation } from 'react-i18next';
import type { SetEntry } from '@/entities/workout';

interface Props {
  index: number;
  set: SetEntry;
  accent: string;
  onChange: (patch: Partial<SetEntry>) => void;
}

/** One set: weight, reps − / +, and the "done" plate. */
export function SetRow({ index: i, set: s, accent, onChange }: Props) {
  const { t } = useTranslation();
  return (
    <li className="flex items-center gap-2 rounded-2xl bg-floor/60 px-2.5 py-2 sm:gap-3 sm:px-3">
      <span className="numeral w-5 shrink-0 text-center text-sm text-dust" aria-hidden>
        {i + 1}
      </span>
      <label className="flex items-center gap-1.5">
        <input
          type="number"
          inputMode="decimal"
          step="1.25"
          min="0"
          value={s.load}
          onChange={(e) => onChange({ load: e.target.value })}
          aria-label={`${t('today.set', { n: i + 1 })}, ${t('today.kg')}`}
          className="numeral h-11 w-[5.25rem] rounded-xl border border-rail bg-mat px-1.5 text-center text-base text-chalk focus:border-chalk focus:outline-none"
        />
        <span className="text-xs text-dust">{t('today.kg')}</span>
      </label>
      <div className="ml-auto flex items-center">
        <button
          type="button"
          aria-label={t('today.lessReps')}
          onClick={() => onChange({ reps: Math.max(0, s.reps - 1) })}
          className="size-9 rounded-full text-xl text-dust hover:bg-mat-raised hover:text-chalk"
        >
          −
        </button>
        <span className="numeral w-8 text-center text-xl" aria-live="polite">
          {s.reps}
        </span>
        <button
          type="button"
          aria-label={t('today.moreReps')}
          onClick={() => onChange({ reps: s.reps + 1 })}
          className="size-9 rounded-full text-xl text-dust hover:bg-mat-raised hover:text-chalk"
        >
          +
        </button>
      </div>
      <button
        type="button"
        role="checkbox"
        aria-checked={s.done}
        aria-label={t('today.set', { n: i + 1 })}
        onClick={() => onChange({ done: !s.done })}
        className="grid size-10 shrink-0 place-items-center rounded-full border-2 transition-colors"
        style={{ borderColor: accent, background: s.done ? accent : 'transparent' }}
      >
        <span className={`block size-3 rounded-full ${s.done ? 'bg-floor' : 'bg-transparent'}`} />
      </button>
    </li>
  );
}
