import { useInfiniteQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Ban, ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DeleteWorkoutSheet } from '@/features/correct-workout';
import { formatRest } from '@/features/rest-timer';
import {
  getListWorkoutsQueryKey,
  listWorkouts,
  useActiveProgram,
  type HistoryExerciseDto,
  type HistorySetDto,
  type WorkoutHistoryItemDto,
} from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { cn, errorText, formatDay, formatKg } from '@/shared/lib';
import { Badge, Button, Card, ErrorNote } from '@/shared/ui';
import { READINESS_COLOR } from '../config/readiness';

const PAGE = 20;

/**
 * The workout feed, newest first, 20 at a time; a row opens to its sets, their rest and the note.
 * A workout that can still be corrected (task 022) has "Исправить" and "Удалить" there.
 */
export function WorkoutHistory({ day }: { day?: string }) {
  const { t } = useTranslation();
  const feed = useInfiniteQuery({
    queryKey: getListWorkoutsQueryKey({ limit: PAGE }),
    queryFn: ({ pageParam }) => listWorkouts({ limit: PAGE, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];
  // Where the running programme is: deleting a workout of this week gives the session back.
  const position = useActiveProgram().data?.position ?? null;
  // Opened from a day of Today's week (053): to its first line, or the nearest day before.
  const target = day ? items.find((w) => w.performedOn <= day)?.id : undefined;
  useEffect(() => {
    if (!target) return;
    document.getElementById(`feed-${target}`)?.scrollIntoView({ block: 'start' });
  }, [target]);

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
          <li key={w.id} id={`feed-${w.id}`} className="scroll-mt-4">
            {w.kind === 'skip' ? (
              <SkipRow skip={w} />
            ) : (
              <WorkoutRow workout={w} position={position} />
            )}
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

/** A set as the feed shows it: body weight included in the total → a weighted pull-up / dip, "+added". */
const setText = (s: HistorySetDto, locale: string) =>
  `${s.totalLoad > s.load ? '+' : ''}${formatKg(s.load, locale)} × ${String(s.reps)}`;

function WorkoutRow({
  workout: w,
  position,
}: {
  workout: WorkoutHistoryItemDto;
  position: { block: number; week: number } | null;
}) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // A programme session goes back into a running week, or becomes a skip of a closed one.
  const after =
    w.kind !== 'program'
      ? null
      : position && w.block === position.block && w.week === position.week
        ? 'back'
        : 'skip';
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
          <span className="flex min-w-0 items-center gap-2">
            <span className="heading truncate">{w.sessionName ?? lead?.name ?? '—'}</span>
            {w.kind === 'free' && <Badge className="shrink-0">{t('correct.free')}</Badge>}
          </span>
          <span className="body-sm text-ink-muted">{summary}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end">
          <span className="numeral-md tabular-nums">
            {lead?.oneRepMaxAfter !== null && lead?.oneRepMaxAfter !== undefined ? (
              formatKg(lead.oneRepMaxAfter, locale)
            ) : (
              <>
                <span aria-hidden>—</span>
                <span className="sr-only">{t('progress.noValue')}</span>
              </>
            )}
          </span>
          {/* The number alone says nothing: which one it is (task 066). */}
          <span className="caption text-ink-muted">{t('progress.oneRepMax')}</span>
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
        <div className="flex flex-col gap-3 px-4 pb-4 sm:px-5 sm:pb-5">
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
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
                {e.sets.some((s) => s.restSeconds != null) ? (
                  // Timed rest: a line per set, "отдых 2:10" next to it.
                  <ol className="m-0 flex list-none flex-col gap-0.5 p-0">
                    {e.sets.map((s) => (
                      <li key={s.id} className="body-sm flex gap-3 tabular-nums text-ink-muted">
                        <span>{setText(s, locale)}</span>
                        {s.restSeconds != null && (
                          <span>{t('notebook.rest', { time: formatRest(s.restSeconds) })}</span>
                        )}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <span className="body-sm tabular-nums text-ink-muted">
                    {e.sets.map((s) => setText(s, locale)).join(', ') || '—'}
                  </span>
                )}
              </li>
            ))}
          </ul>
          {w.notes && <p className="body-sm m-0 whitespace-pre-line text-ink">{w.notes}</p>}
          {w.editable && (
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="secondary">
                <Link to="/progress/workouts/$workoutId" params={{ workoutId: w.id }}>
                  {t('correct.edit')}
                </Link>
              </Button>
              <Button variant="ghost" onClick={() => setDeleting(true)}>
                {t('correct.delete')}
              </Button>
              <DeleteWorkoutSheet
                workout={w}
                after={after}
                open={deleting}
                onOpenChange={setDeleting}
              />
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
