import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useGetProgram } from '../api/generated/catalog/catalog';
import { getGetTodayQueryKey, useStartProgram } from '../api/generated/me/me';
import type { ExerciseDto, ProgramDetailDto } from '../api/generated/model';
import { Button, ErrorNote, Field, Spinner } from '../components/ui';
import { errorText } from '../lib/errors';

/** Lifts whose weights come from the periodised rules — the ones worth a 1RM up front. */
function periodisedLifts(program: ProgramDetailDto, variant: string): ExerciseDto[] {
  const seen = new Map<string, ExerciseDto>();
  for (const s of program.sessions) {
    for (const e of s.exercises) {
      const rule = (e.rules[variant] ?? Object.values(e.rules)[0]) as { type?: string } | undefined;
      if (e.role === 'main' && (rule?.type === 'repWave' || rule?.type === 'blockStep'))
        seen.set(e.exercise.id, e.exercise);
    }
  }
  return [...seen.values()];
}

export function StartProgramPage({ slug }: { slug: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const program = useGetProgram(slug);
  const start = useStartProgram();
  const [variant, setVariant] = useState<string | null>(null);
  const [bodyweight, setBodyweight] = useState('');
  const [sets, setSets] = useState<Record<string, { load: string; reps: string }>>({});

  const chosen = variant ?? program.data?.variants[0] ?? '';
  const lifts = useMemo(
    () => (program.data ? periodisedLifts(program.data, chosen) : []),
    [program.data, chosen],
  );
  const needsBodyweight = lifts.some((l) => l.bodyweightLoaded);

  if (program.error) return <ErrorNote>{errorText(t, program.error)}</ErrorNote>;
  if (!program.data) return <Spinner />;
  const p = program.data;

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
      <Button type="submit" disabled={start.isPending}>
        {t('start.cta')}
      </Button>
    </form>
  );
}
