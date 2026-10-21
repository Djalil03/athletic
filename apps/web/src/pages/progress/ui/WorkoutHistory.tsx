import { useInfiniteQuery } from '@tanstack/react-query';
import { Ban, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getListWorkoutsQueryKey,
  listWorkouts,
  type HistoryExerciseDto,
  type WorkoutHistoryItemDto,
} from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { cn, errorText, formatDay, formatKg } from '@/shared/lib';
import { Button, Card, ErrorNote } from '@/shared/ui';
import { READINESS_COLOR } from '../config/readiness';

const PAGE = 20;

/** The workout feed, newest first, 20 at a time; a row opens to its sets. */
export function WorkoutHistory() {
  const { t } = useTranslation();
  const feed = useInfiniteQuery({
    queryKey: getListWorkoutsQueryKey({ limit: PAGE }),
    queryFn: ({ pageParam }) => listWorkouts({ limit: PAGE, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <section className="flex flex-col gap-3" aria-labelledby="history-title">
      <h2 id="history-title" className="title m-0">
        {t('progress.history')}
      </h2>
      {feed.error ? <ErrorNote>{errorText(t, feed.error)}</ErrorNote> : null}
      {feed.isSuccess && items.length === 0 && (
        <p className="body m-0 text-ink-muted">{t('progress.historyEmpty')}</p>
      )}
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {items.map((w) => (
          <li key={w.id}>
            {w.kind === 'skip' ? <SkipRow skip={w} /> : <WorkoutRow workout={w} />}
          </li>
        ))}
      </ol>
      {feed.hasNextPage && (
        <Button
          variant="secondary"
          block
          onClick={() => void feed.fetchNextPage()}
          loading={feed.isFetchingNextPage}
          loadingText={t('common.loading')}
        >
          {t('progress.more')}
        </Button>
      )}
    </section>
  );
}

/** A session of a week the athlete moved on from: one line, nothing to open (task 019). */
function SkipRow({ skip }: { skip: WorkoutHistoryItemDto }) {
  const { t } = useTranslation();
  return (
    <Card tone="flat" className="flex items-center gap-4 text-ink-muted">
      <Ban size={18} strokeWidth={2.2} aria-hidden className="shrink-0" />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="label truncate">
          {t('progress.skip', { name: skip.sessionName ?? '—' })}
        </span>
        <span className="body-sm">{formatDay(skip.performedOn, currentLocale())}</span>
      </span>
    </Card>
  );
}

function WorkoutRow({ workout: w }: { workout: WorkoutHistoryItemDto }) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const [open, setOpen] = useState(false);
  // The first exercise is the session's lead lift: its 1RM and outcome sum the row up.
  const lead = w.exercises[0] as HistoryExerciseDto | undefined;
  const summary = [
    formatDay(w.performedOn, locale),
    w.readiness ? t(`progress.readiness.${w.readiness}`) : '',
    lead?.outcome ? t(`progress.outcome.${lead.outcome}`) : '',
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Card tone="flat" className="p-0 sm:p-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full cursor-pointer items-center gap-4 rounded-xl p-4 text-left sm:p-5"
      >
        <span
          aria-hidden
          className="size-3 shrink-0 rounded-pill"
          style={{ background: w.readiness ? READINESS_COLOR[w.readiness] : 'var(--ink-muted)' }}
        />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="heading truncate">{w.sessionName ?? lead?.name ?? '—'}</span>
          <span className="body-sm text-ink-muted">{summary}</span>
        </span>
        <span className="numeral-md shrink-0 tabular-nums">
          {lead?.oneRepMaxAfter !== null && lead?.oneRepMaxAfter !== undefined ? (
            formatKg(lead.oneRepMaxAfter, locale)
          ) : (
            <>
              <span aria-hidden>—</span>
              <span className="sr-only">{t('progress.noValue')}</span>
            </>
          )}
        </span>
        <ChevronDown
          size={20}
          strokeWidth={2.2}
          aria-hidden
          className={cn(
            'shrink-0 text-ink-muted transition-transform duration-(--duration-fast)',
            open && 'rotate-180',
          )}
        />
      </button>
      {open && (
        <ul className="m-0 flex list-none flex-col gap-3 px-4 pb-4 sm:px-5 sm:pb-5">
          {w.exercises.map((e, i) => (
            <li key={i} className="flex flex-col gap-1 rounded-lg bg-surface-sunken px-4 py-3">
              <span className="flex items-baseline justify-between gap-3">
                <span className="label">{e.name}</span>
                {e.outcome && (
                  <span className="caption shrink-0 text-ink-muted">
                    {t(`progress.outcome.${e.outcome}`)}
                  </span>
                )}
              </span>
              <span className="body-sm tabular-nums text-ink-muted">
                {e.sets
                  .map(
                    (s) =>
                      // Body weight included in the total → a weighted pull-up / dip: show "+added".
                      `${s.totalLoad > s.load ? '+' : ''}${formatKg(s.load, locale)} × ${s.reps}`,
                  )
                  .join(', ') || '—'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
