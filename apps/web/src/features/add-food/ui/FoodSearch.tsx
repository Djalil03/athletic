import { useInfiniteQuery } from '@tanstack/react-query';
import { Info, Plus, ScanBarcode, Search } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { getListFoodsQueryKey, listFoods, type FoodDto, type ListFoodsScope } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { cn, errorText, formatNumber } from '@/shared/lib';
import { Badge, Button, ErrorNote, IconButton, SegmentedControl } from '@/shared/ui';

const SEARCH_DELAY_MS = 200;

/**
 * Find a food (task 044, SPEC nutrition 6): the search field with the scanner at its end, «Недавние
 * / Мои / Все», results with their kcal per 100 g. Arrows choose, Enter takes it, Shift+Enter
 * opens its card; «Создать «…»» when nothing fits.
 */
export function FoodSearch({
  onPick,
  onInfo,
  onCreate,
  onScan,
}: {
  onPick: (food: FoodDto) => void;
  onInfo: (food: FoodDto) => void;
  /** The search text, to start the own food from. */
  onCreate: (name: string) => void;
  onScan: () => void;
}) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const id = useId();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<ListFoodsScope>('all');
  const [active, setActive] = useState(0);
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(text.trim()), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [text]);

  const params = { ...(query && { query }), scope };
  const found = useInfiniteQuery({
    queryKey: [...getListFoodsQueryKey(params), 'pages'],
    queryFn: ({ pageParam, signal }) =>
      listFoods({ ...params, ...(pageParam && { cursor: pageParam }) }, { signal }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const options = found.data?.pages.flatMap((p) => p.items) ?? [];
  const current = Math.min(active, Math.max(options.length - 1, 0));
  const optionId = (i: number) => `${id}-option-${String(i)}`;
  const exact = options.some((f) => f.name.toLocaleLowerCase() === query.toLocaleLowerCase());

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
      if (e.shiftKey) onInfo(options[current]);
      else onPick(options[current]);
    }
  };

  const empty =
    scope === 'recent'
      ? t('addFood.nothingRecent')
      : scope === 'mine'
        ? t('addFood.nothingMine')
        : t('addFood.nothing');

  return (
    <div className="flex min-w-0 flex-col gap-4 px-1 pt-1">
      <div className="flex h-12 items-center gap-2 rounded-lg bg-surface pr-1 pl-3 shadow-[inset_0_0_0_1px_var(--line)] focus-within:shadow-[inset_0_0_0_2px_var(--focus)]">
        <Search size={18} strokeWidth={2.2} aria-hidden className="text-ink-muted" />
        <input
          type="search"
          role="combobox"
          aria-label={t('addFood.search')}
          aria-expanded={options.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={options.length > 0 ? optionId(current) : undefined}
          aria-describedby={`${id}-hint`}
          // Opening the sheet is asking to search.
          autoFocus
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder={t('addFood.search')}
          autoComplete="off"
          enterKeyHint="search"
          className="body h-full min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-muted"
        />
        <IconButton aria-label={t('addFood.scan')} onClick={onScan}>
          <ScanBarcode size={20} strokeWidth={2.2} aria-hidden />
        </IconButton>
      </div>
      <span id={`${id}-hint`} className="sr-only">
        {t('addFood.infoHint')}
      </span>

      <SegmentedControl
        label={t('addFood.tabsLabel')}
        value={scope}
        onChange={(s) => {
          setScope(s);
          setActive(0);
        }}
        options={(['recent', 'mine', 'all'] as const).map((s) => ({
          value: s,
          label: t(`addFood.tabs.${s}`),
        }))}
      />

      {/* Above the list: with Open Food Facts the list may go on for pages. */}
      {found.isSuccess && !exact && (query || scope === 'mine') && (
        <Button className="self-start" onClick={() => onCreate(query)}>
          <Plus size={18} strokeWidth={2.4} aria-hidden />
          {query ? t('addFood.create', { name: query }) : t('addFood.createEmpty')}
        </Button>
      )}

      {found.error ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorNote>{errorText(t, found.error)}</ErrorNote>
          <Button onClick={() => void found.refetch()}>{t('addFood.retry')}</Button>
        </div>
      ) : null}

      <div
        id={`${id}-list`}
        role="listbox"
        aria-label={t('addFood.results')}
        className="flex flex-col"
      >
        {options.map((f, i) => (
          <div
            key={f.id}
            id={optionId(i)}
            role="option"
            aria-selected={i === current}
            onClick={() => onPick(f)}
            onMouseMove={() => i !== current && setActive(i)}
            className={cn(
              'flex min-h-14 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5',
              i === current && 'bg-surface-sunken',
            )}
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="body truncate text-ink">{f.name}</span>
              <span className="caption truncate text-ink-muted">
                {[f.brand, t('addFood.kcalPer100', { kcal: formatNumber(f.kcal, locale) })]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </span>
            {f.source === 'estimate' ? (
              <Badge className="shrink-0">{t('addFood.estimate')}</Badge>
            ) : f.own ? (
              <Badge className="shrink-0">{t('addFood.own')}</Badge>
            ) : f.type === 'dish' ? (
              <Badge className="shrink-0">{t('addFood.dish')}</Badge>
            ) : null}
            {/*
              For the pointer only: an option may not hold anything focusable, so this is not a
              button; the keyboard has Shift+Enter (the hint of the field says so).
            */}
            <span
              aria-hidden
              onClick={(ev) => {
                ev.stopPropagation();
                onInfo(f);
              }}
              className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-pill text-ink-muted hover:bg-surface hover:text-ink"
            >
              <Info size={20} strokeWidth={2.2} />
            </span>
          </div>
        ))}
      </div>

      {(found.isPending || isFetchingNextPage) && (
        <p role="status" className="body-sm m-0 text-ink-muted">
          {t('addFood.loading')}
        </p>
      )}
      {found.isSuccess && options.length === 0 && (
        <p className="body-sm m-0 text-ink-muted" role="status">
          {empty}
        </p>
      )}
      <div ref={sentinel} aria-hidden className="h-px" />
    </div>
  );
}
