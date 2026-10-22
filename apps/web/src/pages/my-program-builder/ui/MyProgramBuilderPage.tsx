import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getActiveProgramQueryKey,
  getGetTodayQueryKey,
  useActiveProgram,
  useCreateMyProgram,
  useListMyWorkouts,
  type MyProgramInputDtoMethod,
} from '@/shared/api';
import { cn, errorText, fieldErrorsOf, localIsoDate } from '@/shared/lib';
import {
  Button,
  Card,
  ErrorNote,
  IconButton,
  SegmentedControl,
  Spinner,
  TextField,
} from '@/shared/ui';

const MAX_SESSIONS = 6;

/**
 * «Собрать программу» (task 038, SPEC programs 5): 1–6 of one's own workouts in the order of the
 * week, a name, the method — double progression or just logging — and «Начать программу»: the
 * week runs in «Сегодня» like any programme, without a wave or reviews.
 */
export function MyProgramBuilderPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const list = useListMyWorkouts();
  const active = useActiveProgram();
  const create = useCreateMyProgram();
  const [chosen, setChosen] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [method, setMethod] = useState<MyProgramInputDtoMethod>('double');
  const errors = fieldErrorsOf(create.error) ?? {};

  if (list.error) return <ErrorNote>{errorText(t, list.error)}</ErrorNote>;
  if (!list.data) return <Spinner />;
  const byId = new Map(list.data.map((w) => [w.id, w]));
  const toggle = (id: string) =>
    setChosen((c) =>
      c.includes(id) ? c.filter((x) => x !== id) : c.length < MAX_SESSIONS ? [...c, id] : c,
    );
  const move = (i: number, delta: -1 | 1) =>
    setChosen((c) => {
      const next = [...c];
      const [item] = next.splice(i, 1);
      next.splice(i + delta, 0, item);
      return next;
    });

  const start = async () => {
    const res = await create
      .mutateAsync({ data: { name, sessionIds: chosen, method, startedOn: localIsoDate() } })
      .catch(() => null);
    if (!res) return;
    for (const queryKey of [getGetTodayQueryKey(), getActiveProgramQueryKey()])
      await qc.invalidateQueries({ queryKey });
    await navigate({ to: '/' });
  };

  return (
    <div className="flex flex-col gap-6">
      <Link to="/my-workouts" className="body-sm text-ink-muted no-underline hover:text-ink">
        {t('myWorkouts.title')}
      </Link>
      <div className="flex flex-col gap-2">
        <h1 className="display m-0">{t('builder.title')}</h1>
        <p className="body m-0 text-ink-muted">{t('builder.hint', { n: MAX_SESSIONS })}</p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="label mb-2">{t('builder.pick')}</legend>
        {list.data.map((w) => {
          const on = chosen.includes(w.id);
          return (
            <button
              key={w.id}
              type="button"
              role="checkbox"
              aria-checked={on}
              disabled={!on && chosen.length >= MAX_SESSIONS}
              onClick={() => toggle(w.id)}
              className={cn(
                'flex min-h-14 w-full flex-col items-start gap-0.5 rounded-2xl border px-5 py-3 text-left transition-colors disabled:opacity-60',
                on ? 'border-ink bg-primary text-on-primary' : 'border-line bg-surface text-ink',
              )}
            >
              <span className="body font-semibold">{w.name}</span>
              <span className={cn('body-sm', on ? 'opacity-80' : 'text-ink-muted')}>
                {w.exercises.map((e) => e.exercise.name).join(' · ')}
              </span>
            </button>
          );
        })}
      </fieldset>

      {chosen.length > 0 && (
        <section className="flex flex-col gap-2" aria-labelledby="builder-week">
          <h2 id="builder-week" className="heading m-0">
            {t('builder.week')}
          </h2>
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {chosen.map((id, i) => (
              <li key={id}>
                <Card tone="flat" className="flex items-center justify-between gap-3 py-3">
                  <span className="body">
                    {i + 1}. {byId.get(id)?.name}
                  </span>
                  <span className="flex gap-1">
                    <IconButton
                      variant="secondary"
                      aria-label={t('notebook.up')}
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                    >
                      <ArrowUp size={18} strokeWidth={2.4} aria-hidden />
                    </IconButton>
                    <IconButton
                      variant="secondary"
                      aria-label={t('notebook.down')}
                      disabled={i === chosen.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDown size={18} strokeWidth={2.4} aria-hidden />
                    </IconButton>
                  </span>
                </Card>
              </li>
            ))}
          </ol>
        </section>
      )}

      <TextField
        label={t('builder.name')}
        value={name}
        maxLength={80}
        onChange={(e) => setName(e.target.value)}
        error={errors.name ? t(`fieldErrors.${errors.name}`) : undefined}
      />
      <div className="flex flex-col gap-2">
        <SegmentedControl
          label={t('builder.method')}
          value={method}
          onChange={setMethod}
          options={[
            { value: 'double', label: t('builder.double') },
            { value: 'none', label: t('builder.none') },
          ]}
        />
        <p className="body-sm m-0 text-ink-muted">{t(`builder.methodHint.${method}`)}</p>
      </div>

      <div className="sticky bottom-[calc(var(--nav-h)+var(--space-3))] z-20 -mx-2 flex flex-col gap-2 rounded-xl bg-glass p-2 shadow-lg [-webkit-backdrop-filter:var(--glass-blur)] [backdrop-filter:var(--glass-blur)] md:bottom-4">
        {active.data && (
          <p className="body-sm m-0 px-2 text-ink-muted">
            {t('builder.replaces', { name: active.data.programName })}
          </p>
        )}
        {create.error && !errors.name ? <ErrorNote>{errorText(t, create.error)}</ErrorNote> : null}
        <Button
          variant="primary"
          size="lg"
          block
          disabled={chosen.length === 0 || !name.trim()}
          loading={create.isPending}
          onClick={() => void start()}
        >
          {t('builder.start')}
        </Button>
      </div>
    </div>
  );
}
