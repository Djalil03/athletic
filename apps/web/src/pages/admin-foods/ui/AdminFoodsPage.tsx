import { useInfiniteQuery } from '@tanstack/react-query';
import { Link, Outlet, useNavigate, useParams } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getListAdminFoodsQueryKey,
  listAdminFoods,
  useGetAdminFood,
  type AdminFoodDto,
  type ListAdminFoodsParams,
} from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { errorText, formatKg, formatNumber } from '@/shared/lib';
import { Badge, Button, ErrorNote, SegmentedControl, Spinner, Toggle } from '@/shared/ui';
import { FoodEditor } from './FoodEditor';
import { FoodReviewQueue } from './FoodReviewQueue';

const select =
  'h-10 min-w-0 rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-ink focus:outline-none';
const SEARCH_DELAY_MS = 250;

/** The name in the admin's language, else Russian, else the slug. */
export const nameOf = (f: AdminFoodDto, locale: string): string =>
  f.translations.find((t) => t.locale === locale)?.name ??
  f.translations.find((t) => t.locale === 'ru')?.name ??
  f.slug ??
  '';

/**
 * «Продукты» of the admin area (task 045): our base, Open Food Facts and the athletes' own — a
 * filtered list on the left (a page at a time: the import is thousands), the form on the right.
 */
export function AdminFoodsPage() {
  const { t } = useTranslation();
  const { foodId } = useParams({ strict: false });
  const [tab, setTab] = useState<'list' | 'review'>('list');
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  // The owner checks our own base first; Open Food Facts is thousands of rows.
  const [source, setSource] = useState('athletic');
  const [status, setStatus] = useState('');
  const [mismatch, setMismatch] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(text.trim()), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [text]);

  const params: ListAdminFoodsParams = {
    ...(query && { query }),
    ...(type && { type: type as ListAdminFoodsParams['type'] }),
    ...(source && { source: source as ListAdminFoodsParams['source'] }),
    ...(status && { status: status as ListAdminFoodsParams['status'] }),
    ...(mismatch && { mismatch: true }),
  };
  const found = useInfiniteQuery({
    queryKey: [...getListAdminFoodsQueryKey(params), 'pages'],
    queryFn: ({ pageParam, signal }) =>
      listAdminFoods({ ...params, ...(pageParam && { cursor: pageParam }) }, { signal }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const items = found.data?.pages.flatMap((p) => p.items) ?? [];

  const tabs = (
    <SegmentedControl
      label={t('adminUi.tabs')}
      value={tab}
      onChange={setTab}
      options={[
        { value: 'list', label: t('adminFoods.tabs.list') },
        { value: 'review', label: t('adminFoods.tabs.review') },
      ]}
    />
  );
  if (tab === 'review')
    return (
      <div className="flex max-w-3xl flex-col gap-4">
        {tabs}
        <FoodReviewQueue />
      </div>
    );

  return (
    <div className="grid gap-6 md:grid-cols-[22rem_minmax(0,1fr)] lg:grid-cols-[24rem_minmax(0,1fr)]">
      <aside className={`flex-col gap-3 ${foodId ? 'hidden md:flex' : 'flex'}`}>
        {tabs}
        <Button asChild variant="primary" block>
          <Link to="/admin/foods/$foodId" params={{ foodId: 'new' }}>
            {t('adminFoods.newFood')}
          </Link>
        </Button>
        <input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('adminFoods.search')}
          aria-label={t('adminFoods.search')}
          className={`${select} h-11`}
        />
        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label={t('adminFoods.allTypes')}
            value={type}
            onChange={(e) => setType(e.target.value)}
            className={select}
          >
            <option value="">{t('adminFoods.allTypes')}</option>
            <option value="product">{t('adminFoods.types.product')}</option>
            <option value="dish">{t('adminFoods.types.dish')}</option>
          </select>
          <select
            aria-label={t('adminFoods.allSources')}
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className={select}
          >
            <option value="">{t('adminFoods.allSources')}</option>
            {(['athletic', 'off', 'user', 'estimate'] as const).map((s) => (
              <option key={s} value={s}>
                {t(`adminFoods.sources.${s}`)}
              </option>
            ))}
          </select>
          <select
            aria-label={t('adminFoods.allStatuses')}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className={`${select} col-span-2`}
          >
            <option value="">{t('adminFoods.allStatuses')}</option>
            <option value="machine">{t('adminFoods.machine')}</option>
            <option value="reviewed">{t('adminFoods.reviewedAll')}</option>
          </select>
        </div>
        <Toggle label={t('adminFoods.mismatchOnly')} checked={mismatch} onChange={setMismatch} />

        {found.error ? <ErrorNote>{errorText(t, found.error)}</ErrorNote> : null}
        {found.data && (
          <p className="body-sm m-0 text-ink-muted" role="status">
            {t('adminFoods.total', { n: found.data.pages[0]?.total ?? 0 })}
          </p>
        )}
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {items.map((f) => (
            <FoodRow key={f.id} food={f} />
          ))}
          {found.isSuccess && items.length === 0 && (
            <li className="py-6 text-center text-sm text-ink-muted">{t('adminFoods.nothing')}</li>
          )}
        </ul>
        {found.isPending && <Spinner />}
        {found.hasNextPage && (
          <Button loading={found.isFetchingNextPage} onClick={() => void found.fetchNextPage()}>
            {t('adminFoods.more')}
          </Button>
        )}
      </aside>
      <section
        className={foodId ? 'flex min-w-0 flex-col gap-4' : 'hidden min-w-0 md:flex md:flex-col'}
      >
        {foodId && (
          <Link to="/admin/foods" className="text-sm text-ink-muted hover:text-ink md:hidden">
            {t('adminFoods.back')}
          </Link>
        )}
        <Outlet />
      </section>
    </div>
  );
}

/** A row: the name, the values per 100 g, the measures as chips, what needs attention. */
function FoodRow({ food: f }: { food: AdminFoodDto }) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const name = nameOf(f, locale);
  const draft = f.translations.some((tr) => tr.status === 'machine');
  return (
    <li>
      <Link
        to="/admin/foods/$foodId"
        params={{ foodId: f.id }}
        className="flex flex-col gap-1 rounded-xl px-3 py-2.5 hover:bg-surface"
        activeProps={{ className: 'bg-surface-sunken hover:bg-surface-sunken' }}
      >
        <span className="leading-snug">{name}</span>
        <span className="text-xs text-ink-muted tabular-nums">
          {[
            t(`adminFoods.types.${f.type}`),
            `${formatNumber(f.kcal, locale)} ${t('nutrition.kcal')}`,
            `${t('nutrition.shortProtein')} ${formatKg(f.protein, locale)}`,
            `${t('nutrition.shortFat')} ${formatKg(f.fat, locale)}`,
            `${t('nutrition.shortCarbs')} ${formatKg(f.carbs, locale)}`,
          ].join(' · ')}
        </span>
        <span className="flex flex-wrap gap-1">
          {f.measures.map((m) => (
            <Badge key={m.key}>
              {t(`nutrition.measure.${m.key}`, { count: 1 })} {formatKg(m.grams, locale)}{' '}
              {t('nutrition.grams')}
            </Badge>
          ))}
          {draft && <Badge tone="accent">{t('adminFoods.badge.draft')}</Badge>}
          {f.mismatch && <Badge tone="accent">{t('adminFoods.badge.mismatch')}</Badge>}
          {f.source === 'off' && <Badge>{t('adminFoods.badge.off')}</Badge>}
          {f.source === 'user' && <Badge>{t('adminFoods.badge.user')}</Badge>}
          {f.hidden && <Badge>{t('adminFoods.badge.hidden')}</Badge>}
        </span>
      </Link>
    </li>
  );
}

export function FoodPlaceholder() {
  const { t } = useTranslation();
  return <p className="rounded-3xl bg-surface p-8 text-ink-muted">{t('adminFoods.pick')}</p>;
}

/** The form of `/admin/foods/:id` (`new` = create). */
export function FoodEditPage({ foodId }: { foodId: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isNew = foodId === 'new';
  const food = useGetAdminFood(foodId, { query: { enabled: !isNew } });
  if (!isNew && food.error) return <ErrorNote>{errorText(t, food.error)}</ErrorNote>;
  if (!isNew && !food.data) return <Spinner />;
  return (
    <FoodEditor
      key={foodId}
      food={isNew ? null : (food.data ?? null)}
      onSaved={(saved) => {
        if (isNew) void navigate({ to: '/admin/foods/$foodId', params: { foodId: saved.id } });
      }}
      onDeleted={() => void navigate({ to: '/admin/foods' })}
    />
  );
}
