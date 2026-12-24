import { useInfiniteQuery } from '@tanstack/react-query';
import { Dumbbell, Info, Plus, Search } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { ExerciseCardSheet } from '@/entities/exercise';
import { getListExercisesQueryKey, listExercises, type ExerciseDto } from '@/shared/api';
import { cn, errorText, mediaUrl } from '@/shared/lib';
import { Badge, Button, ErrorNote, Sheet } from '@/shared/ui';
import { initialFilters, searchParams, type PickerFilters } from '../model/filters';
import { useMyGym } from '../model/gym';
import { FilterBar } from './FilterBar';
import { OwnExerciseActions } from './OwnExerciseActions';
import { OwnExerciseSheet } from './OwnExerciseSheet';

/** What a row needs; the catalogue's list items have more (images, recent, own). */
export type PickedExercise = ExerciseDto & {
  images?: string[];
  recent?: boolean;
  own?: boolean;
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "Заменить: …", "+ упражнение", "Упражнение". */
  title: string;
  /** The slot's alternatives, on top while nothing is typed (replace only). */
  alternatives?: readonly ExerciseDto[];
  /**
   * The exercise being replaced (task 066): while nothing is typed the list is ordered by it —
   * the same muscles and kind of force first, then the same muscles, then the rest.
   */
  similarTo?: string;
  /** Not offered: the one already in the place, the alternatives already chosen. */
  exclude?: readonly string[];
  onPick: (exercise: PickedExercise) => void;
  /** «Мой зал» on from the start when the profile has one; off for the programme editor. */
  gymFirst?: boolean;
  /** The button of the exercise card opened from a row: "Добавить в тренировку", … */
  pickLabel?: string;
}

const SEARCH_DELAY_MS = 200;

/**
 * The one way to pick an exercise (task 026, SPEC exercise-catalog S2–S4): the notebook, a free
 * workout, the programme editor. The whole screen on a phone; the search has the focus; filters
 * under it; results a page at a time as the list scrolls. Arrows move through the results,
 * Enter picks, Esc closes.
 */
export function ExercisePicker({ open, onOpenChange, title, ...body }: Props) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      closeLabel={t('week.close')}
      size="full"
      onOpenAutoFocus={(e) => {
        e.preventDefault();
        input.current?.focus();
      }}
    >
      {/* Mounted only while open: every opening starts from the profile's gym and no text. */}
      <PickerBody
        {...body}
        input={input}
        onPick={(e) => {
          body.onPick(e);
          onOpenChange(false);
        }}
      />
    </Sheet>
  );
}

function PickerBody({
  alternatives = [],
  exclude = [],
  similarTo,
  onPick,
  gymFirst = true,
  pickLabel,
  input,
}: Omit<Props, 'open' | 'onOpenChange' | 'title'> & { input: RefObject<HTMLInputElement | null> }) {
  const { t } = useTranslation();
  const id = useId();
  const gym = useMyGym();
  const [filters, setFilters] = useState<PickerFilters>(() =>
    initialFilters(gymFirst ? gym : null),
  );
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  // The card of a row (task 027): over the picker, its button picks.
  const [info, setInfo] = useState<PickedExercise | null>(null);
  // «Создать «…»» (task 028): the search text becomes an own exercise.
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(text.trim()), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [text]);
  // The profile arrives after the first render on a cold start.
  const [gymSeen, setGymSeen] = useState(gym !== null);
  if (!gymSeen && gym !== null) {
    setGymSeen(true);
    if (gymFirst) setFilters((f) => ({ ...f, myGym: gym.length > 0 }));
  }

  const params = searchParams(filters, query, similarTo);
  const found = useInfiniteQuery({
    // Pages, not a single answer: a key of its own next to the plain query of the same params.
    queryKey: [...getListExercisesQueryKey(params), 'pages'],
    queryFn: ({ pageParam, signal }) =>
      listExercises({ ...params, ...(pageParam && { cursor: pageParam }) }, { signal }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const skip = new Set(exclude);
  const alts = query ? [] : alternatives.filter((a) => !skip.has(a.id));
  const results = (found.data?.pages.flatMap((p) => p.items) ?? []).filter(
    (e) => !skip.has(e.id) && !alts.some((a) => a.id === e.id),
  );
  const options: PickedExercise[] = [...alts, ...results];
  const exact = results.some((e) => e.name.toLocaleLowerCase() === query.toLocaleLowerCase());
  const current = Math.min(active, Math.max(options.length - 1, 0));
  const optionId = (i: number) => `${id}-option-${String(i)}`;

  // The next page when the end of the list scrolls into view.
  const sentinel = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = found;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasNextPage || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting) && !isFetchingNextPage) void fetchNextPage();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const move = (to: number) => {
    const next = Math.max(0, Math.min(to, options.length - 1));
    setActive(next);
    document.getElementById(optionId(next))?.scrollIntoView({ block: 'nearest' });
    if (next >= options.length - 3 && hasNextPage && !isFetchingNextPage) void fetchNextPage();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      move(current + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      move(current - 1);
    } else if (e.key === 'Enter' && options[current]) {
      e.preventDefault();
      if (e.shiftKey) setInfo(options[current]);
      else onPick(options[current]);
    }
  };

  const row = (e: PickedExercise, i: number) => (
    <div
      key={e.id}
      id={optionId(i)}
      role="option"
      aria-selected={i === current}
      onClick={() => onPick(e)}
      onMouseMove={() => i !== current && setActive(i)}
      className={cn(
        'flex min-h-14 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5',
        i === current && 'bg-surface-sunken',
      )}
    >
      <ExerciseThumb images={e.images} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="body truncate text-ink">{e.name}</span>
        {e.primaryMuscles.length > 0 && (
          <span className="caption truncate text-ink-muted">
            {e.primaryMuscles.map((m) => t(`catalog.muscle.${m}`)).join(', ')}
          </span>
        )}
      </span>
      {e.own ? (
        <Badge className="shrink-0">{t('picker.own')}</Badge>
      ) : e.recent ? (
        <Badge className="shrink-0">{t('picker.recent')}</Badge>
      ) : null}
      {/* For the pointer; the keyboard has Shift+Enter (an option holds no buttons of its own). */}
      <button
        type="button"
        aria-hidden
        tabIndex={-1}
        onClick={(ev) => {
          ev.stopPropagation();
          setInfo(e);
        }}
        className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-pill text-ink-muted hover:bg-surface hover:text-ink"
      >
        <Info size={20} strokeWidth={2.2} />
      </button>
    </div>
  );

  return (
    // A little room inside the scrolling sheet, so focus rings are not cut at its edges.
    <div className="flex min-w-0 flex-col gap-4 px-1 pt-1">
      <div className="flex h-12 items-center gap-2 rounded-lg bg-surface px-3 shadow-[inset_0_0_0_1px_var(--line)] focus-within:shadow-[inset_0_0_0_2px_var(--focus)]">
        <Search size={18} strokeWidth={2.2} aria-hidden className="text-ink-muted" />
        <input
          ref={input}
          type="search"
          role="combobox"
          aria-label={t('picker.search')}
          aria-expanded={options.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={options.length > 0 ? optionId(current) : undefined}
          aria-describedby={`${id}-hint`}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder={t('picker.search')}
          autoComplete="off"
          enterKeyHint="search"
          className="body h-full min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-muted"
        />
      </div>
      <span id={`${id}-hint`} className="sr-only">
        {t('card.infoHint')}
      </span>

      <FilterBar
        filters={filters}
        onChange={(next) => {
          setFilters(next);
          setActive(0);
        }}
        hasGym={(gym?.length ?? 0) > 0}
      />

      {found.error ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorNote>{errorText(t, found.error)}</ErrorNote>
          <Button variant="secondary" onClick={() => void found.refetch()}>
            {t('picker.retry')}
          </Button>
        </div>
      ) : null}

      <div
        id={`${id}-list`}
        role="listbox"
        aria-label={t('picker.results')}
        className="flex flex-col"
      >
        {alts.length > 0 && (
          <div role="group" aria-label={t('picker.alternatives')} className="flex flex-col">
            <span aria-hidden className="label px-2 pb-1 text-ink-muted">
              {t('picker.alternatives')}
            </span>
            {alts.map((e, i) => row(e, i))}
          </div>
        )}
        {results.length > 0 && (
          <div role="group" aria-label={t('picker.catalog')} className="flex flex-col">
            {alts.length > 0 && (
              <span aria-hidden className="label px-2 pt-3 pb-1 text-ink-muted">
                {t('picker.catalog')}
              </span>
            )}
            {results.map((e, i) => row(e, alts.length + i))}
          </div>
        )}
      </div>

      {(found.isPending || isFetchingNextPage) && <Skeleton label={t('common.loading')} />}
      {found.isSuccess && options.length === 0 && (
        <p className="body-sm m-0 text-ink-muted" role="status">
          {t('picker.nothing')}
        </p>
      )}
      {/* Nothing or nothing exact: what is in the athlete's gym can be made right here (028). */}
      {query && found.isSuccess && !hasNextPage && !exact && (
        <Button variant="secondary" className="self-start" onClick={() => setCreating(true)}>
          <Plus size={18} strokeWidth={2.4} aria-hidden />
          {t('own.createNamed', { name: query })}
        </Button>
      )}
      <div ref={sentinel} aria-hidden className="h-px" />

      <ExerciseCardSheet
        exercise={info}
        onClose={() => setInfo(null)}
        action={
          info
            ? {
                label: pickLabel ?? t('card.choose'),
                onClick: () => {
                  setInfo(null);
                  onPick(info);
                },
              }
            : undefined
        }
        extra={(card, close) => <OwnExerciseActions card={card} onGone={close} />}
      />
      <OwnExerciseSheet
        open={creating}
        onOpenChange={setCreating}
        initial={{ name: query }}
        onSaved={(card) => {
          setCreating(false);
          onPick(card);
        }}
      />
    </div>
  );
}

/** The first position of the movement, small; lazy, so a long list scrolls without jerks. */
function ExerciseThumb({ images }: { images?: string[] }) {
  const src = images?.[0];
  return (
    <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-md bg-surface-sunken text-ink-muted">
      {src ? (
        <img
          src={mediaUrl(src)}
          alt=""
          loading="lazy"
          decoding="async"
          width={48}
          height={48}
          className="size-full object-cover"
        />
      ) : (
        <Dumbbell size={20} strokeWidth={2.2} aria-hidden />
      )}
    </span>
  );
}

function Skeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-2">
      {[0, 1, 2].map((i) => (
        <div key={i} aria-hidden className="flex items-center gap-3 px-2">
          <span className="size-12 rounded-md bg-surface-sunken motion-safe:animate-pulse" />
          <span className="h-4 flex-1 rounded bg-surface-sunken motion-safe:animate-pulse" />
        </div>
      ))}
    </div>
  );
}
