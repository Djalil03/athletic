import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { gymSwaps } from '@athletic/core';
import { startsWithoutOneRepMax } from '@/entities/program';
import {
  getGetTodayQueryKey,
  useGetMe,
  useStartProgram,
  type ProgramDetailDto,
} from '@/shared/api';
import { errorText, localIsoDate, parseDecimal } from '@/shared/lib';
import { Button, Card, ErrorNote, SegmentedControl, TextField } from '@/shared/ui';
import { periodisedLifts } from '../model/periodised-lifts';
import { GymSwaps } from './GymSwaps';

/**
 * Variant, swaps for what the gym lacks, body weight and a recent heavy set per main lift → starts
 * the programme. A double / linear one asks no 1RM: the weights are picked at the first session.
 */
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
  const pickWeights = useMemo(() => startsWithoutOneRepMax(p.sessions, chosen), [p, chosen]);
  // «Мой зал» (026): what the gym lacks, with the first alternative it has.
  const gym = useGetMe({ query: { staleTime: 5 * 60_000 } }).data?.gymEquipment ?? null;
  const swaps = useMemo(
    () =>
      gymSwaps(
        p.sessions.flatMap((s) =>
          s.exercises.map((e) => ({
            slotId: e.id,
            exercise: e.exercise,
            alternatives: e.alternatives,
          })),
        ),
        gym,
      ),
    [p, gym],
  );
  const [choices, setChoices] = useState<Record<string, string>>({});

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const oneRepMaxes = lifts
      .map((l) => ({
        exerciseId: l.id,
        load: parseDecimal(sets[l.id]?.load ?? ''),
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
    const bw = parseDecimal(bodyweight);
    const res = await start
      .mutateAsync({
        data: {
          programId: p.id,
          variant: chosen,
          startedOn: localIsoDate(),
          bodyweightKg: bw > 0 ? bw : undefined,
          oneRepMaxes,
          ...(Object.keys(choices).length > 0 && { choices }),
        },
      })
      .catch(() => null);
    if (!res) return;
    await qc.invalidateQueries({ queryKey: getGetTodayQueryKey() });
    await navigate({ to: '/' });
  };

  const setField = (id: string, field: 'load' | 'reps', value: string) =>
    setSets((all) => ({
      ...all,
      [id]: { load: all[id]?.load ?? '', reps: all[id]?.reps ?? '', [field]: value },
    }));

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <p className="body-sm m-0 text-ink-muted">{t('start.title')}</p>
        <h1 className="display m-0">{p.name}</h1>
      </header>

      {p.variants.length > 1 && (
        <div className="flex flex-col gap-3">
          <SegmentedControl
            label={t('start.variant')}
            value={chosen}
            onChange={setVariant}
            options={p.variants.map((v) => ({
              value: v,
              label: t(`programs.variant.${v}`, { defaultValue: v }),
              hint: t(`programs.variantShort.${v}`, { defaultValue: '' }),
            }))}
          />
          <p className="body-sm m-0 text-ink-muted">
            {t(`programs.variantHint.${chosen}`, { defaultValue: '' })}
          </p>
        </div>
      )}

      <GymSwaps
        swaps={swaps}
        chosen={choices}
        onChange={setChoices}
        sessionOf={Object.fromEntries(
          p.sessions.flatMap((s) => s.exercises.map((e) => [e.id, s.name])),
        )}
      />

      {pickWeights && (
        <Card tone="flat" className="flex flex-col gap-1">
          <p className="label m-0">{t('start.pickWeights')}</p>
          <p className="body-sm m-0 text-ink-muted">{t('start.pickWeightsHint')}</p>
        </Card>
      )}

      {needsBodyweight && (
        <TextField
          label={t('start.bodyweight')}
          hint={t('start.bodyweightHint')}
          numeric
          value={bodyweight}
          onChange={(e) => setBodyweight(e.target.value)}
          required
        />
      )}

      {lifts.length > 0 && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="heading m-0">{t('start.recentSet')}</h2>
            <p className="body-sm m-0 text-ink-muted">{t('start.recentSetHint')}</p>
          </div>
          {lifts.map((l) => (
            <Card key={l.id} tone="flat" className="flex flex-col gap-4">
              <p className="label m-0">{l.name}</p>
              <div className="grid grid-cols-2 gap-3">
                <TextField
                  label={t('start.weight')}
                  aria-label={`${l.name}: ${t('start.weight')}, ${t('today.kg')}`}
                  suffix={t('today.kg')}
                  numeric
                  value={sets[l.id]?.load ?? ''}
                  onChange={(e) => setField(l.id, 'load', e.target.value)}
                />
                <TextField
                  label={t('today.reps')}
                  aria-label={`${l.name}: ${t('today.reps')}`}
                  inputMode="numeric"
                  value={sets[l.id]?.reps ?? ''}
                  onChange={(e) => setField(l.id, 'reps', e.target.value)}
                />
              </div>
            </Card>
          ))}
        </section>
      )}

      <div className="sticky bottom-[calc(var(--nav-h)+var(--space-3))] z-20 -mx-2 flex flex-col gap-3 rounded-xl bg-glass p-2 shadow-lg [-webkit-backdrop-filter:var(--glass-blur)] [backdrop-filter:var(--glass-blur)] md:bottom-4">
        {start.error ? <ErrorNote>{errorText(t, start.error)}</ErrorNote> : null}
        <Button type="submit" variant="primary" size="lg" block loading={start.isPending}>
          {t('start.cta')}
        </Button>
      </div>
    </form>
  );
}
