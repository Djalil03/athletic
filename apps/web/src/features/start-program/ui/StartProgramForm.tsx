import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { getGetTodayQueryKey, useStartProgram, type ProgramDetailDto } from '@/shared/api';
import { errorText } from '@/shared/lib';
import { LegacyButton, ErrorNote, Field } from '@/shared/ui';
import { periodisedLifts } from '../model/periodised-lifts';

/** Variant, body weight and a recent heavy set per main lift → starts the programme. */
export function StartProgramForm({ program: p }: { program: ProgramDetailDto }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const start = useStartProgram();
  const [variant, setVariant] = useState<string | null>(null);
  const [bodyweight, setBodyweight] = useState('');
  const [sets, setSets] = useState<Record<string, { load: string; reps: string }>>({});

  const chosen = variant ?? p.variants[0] ?? '';
  const lifts = useMemo(() => periodisedLifts(p, chosen), [p, chosen]);
  const needsBodyweight = lifts.some((l) => l.bodyweightLoaded);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const oneRepMaxes = lifts
      .map((l) => ({
        exerciseId: l.id,
        load: Number(sets[l.id]?.load?.replace(',', '.')),
        reps: Number(sets[l.id]?.reps),
      }))
      .filter(
        (x) =>
          Number.isFinite(x.load) &&
          x.load >= 0 &&
          x.reps >= 1 &&
          x.reps <= 20 &&
          sets[x.exerciseId]?.load !== '',
      )
      .map((x) => ({ exerciseId: x.exerciseId, set: { load: x.load, reps: x.reps } }));
    const bw = Number(bodyweight.replace(',', '.'));
    const res = await start
      .mutateAsync({
        data: {
          programId: p.id,
          variant: chosen,
          bodyweightKg: bw > 0 ? bw : undefined,
          oneRepMaxes,
        },
      })
      .catch(() => null);
    if (!res) return;
    await qc.invalidateQueries({ queryKey: getGetTodayQueryKey() });
    await navigate({ to: '/' });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-dust">{t('start.title')}</p>
        <h1 className="font-display text-4xl font-bold">{p.name}</h1>
      </header>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-lg font-semibold">{t('start.variant')}</legend>
        {p.variants.map((v) => (
          <label
            key={v}
            className={`flex cursor-pointer flex-col gap-1 rounded-2xl border-2 p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-chalk ${
              chosen === v ? 'border-chalk bg-mat-raised' : 'border-rail bg-mat'
            }`}
          >
            <input
              type="radio"
              name="variant"
              value={v}
              checked={chosen === v}
              onChange={() => setVariant(v)}
              className="sr-only"
            />
            <span className="font-display text-xl font-semibold">
              {t(`programs.variant.${v}`, { defaultValue: v })}
            </span>
            <span className="text-sm text-dust">
              {t(`programs.variantHint.${v}`, { defaultValue: '' })}
            </span>
          </label>
        ))}
      </fieldset>

      {needsBodyweight && (
        <Field
          label={t('start.bodyweight')}
          hint={t('start.bodyweightHint')}
          inputMode="decimal"
          value={bodyweight}
          onChange={(e) => setBodyweight(e.target.value)}
          required
        />
      )}

      {lifts.length > 0 && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-semibold">{t('start.recentSet')}</h2>
            <p className="max-w-prose text-sm text-dust">{t('start.recentSetHint')}</p>
          </div>
          {lifts.map((l) => (
            <div key={l.id} className="flex flex-col gap-3 rounded-2xl bg-mat p-4">
              <p className="font-semibold">{l.name}</p>
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label={`${t('start.weight')}, ${t('today.kg')}`}
                  inputMode="decimal"
                  value={sets[l.id]?.load ?? ''}
                  onChange={(e) =>
                    setSets((s) => ({
                      ...s,
                      [l.id]: { load: e.target.value, reps: s[l.id]?.reps ?? '' },
                    }))
                  }
                />
                <Field
                  label={t('today.reps')}
                  inputMode="numeric"
                  value={sets[l.id]?.reps ?? ''}
                  onChange={(e) =>
                    setSets((s) => ({
                      ...s,
                      [l.id]: { load: s[l.id]?.load ?? '', reps: e.target.value },
                    }))
                  }
                />
              </div>
            </div>
          ))}
        </section>
      )}

      {start.error ? <ErrorNote>{errorText(t, start.error)}</ErrorNote> : null}
      <LegacyButton type="submit" disabled={start.isPending}>
        {t('start.cta')}
      </LegacyButton>
    </form>
  );
}
