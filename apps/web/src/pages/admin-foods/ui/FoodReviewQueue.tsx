import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getListAdminFoodsQueryKey,
  useListAdminFoods,
  useUpdateFoodTranslation,
  type AdminFoodDto,
} from '@/shared/api';
import { errorText, fieldErrorsOf, type FieldErrors } from '@/shared/lib';
import { Button, ErrorNote, SegmentedControl, Spinner, TextField, toast } from '@/shared/ui';

type ReviewLocale = 'ru' | 'kk' | 'en';
const PAGE = 50;

/**
 * «Вычитка» of the foods (task 045, as exercises in 029): the names of one language still in
 * draft, one card each. Ctrl+Enter marks it read through and the focus goes to the next card;
 * Esc skips it to the end — ten in a row with the keyboard only.
 */
export function FoodReviewQueue() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const id = useId();
  const [locale, setLocale] = useState<ReviewLocale>('kk');
  const [skipped, setSkipped] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, FieldErrors>>({});
  const [focusNext, setFocusNext] = useState<string | null>(null);
  const params = { status: 'machine' as const, locale, limit: PAGE };
  const queue = useListAdminFoods(params);
  const save = useUpdateFoodTranslation();

  const items = queue.data?.items ?? [];
  const list = [
    ...items.filter((f) => !skipped.includes(f.id)),
    ...skipped.flatMap((s) => items.filter((f) => f.id === s)),
  ];
  const fieldOf = (f: AdminFoodDto) => `${id}-${f.id}`;
  const target = focusNext ?? (list[0] ? fieldOf(list[0]) : null);
  useEffect(() => {
    if (target) document.getElementById(target)?.focus();
  }, [target]);

  const next = (after: AdminFoodDto) => {
    const i = list.findIndex((f) => f.id === after.id);
    const following = list[i + 1] ?? list[i - 1];
    setFocusNext(following ? fieldOf(following) : null);
  };

  const markReviewed = async (f: AdminFoodDto, edit: { name: string; aliases: string[] }) => {
    try {
      await save.mutateAsync({ id: f.id, locale, data: { ...edit, status: 'reviewed' } });
      next(f);
      // Out of the queue at once, the list is not reloaded.
      qc.setQueryData(getListAdminFoodsQueryKey(params), (old: typeof queue.data) =>
        old ? { ...old, items: old.items.filter((x) => x.id !== f.id), total: old.total - 1 } : old,
      );
      setErrors(({ [f.id]: _, ...rest }) => rest);
      // The loaded ones are done but more wait: the next ones.
      const left = qc.getQueryData<typeof queue.data>(getListAdminFoodsQueryKey(params));
      if (left && left.items.length === 0 && left.total > 0)
        await qc.invalidateQueries({ queryKey: getListAdminFoodsQueryKey(params) });
    } catch (error) {
      setErrors((all) => ({ ...all, [f.id]: fieldErrorsOf(error) ?? {} }));
      if (!fieldErrorsOf(error)) toast(errorText(t, error), 'error');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <SegmentedControl
          label={t('readThrough.language')}
          value={locale}
          onChange={(l) => {
            setLocale(l);
            setSkipped([]);
            setFocusNext(null);
          }}
          options={(['kk', 'ru', 'en'] as const).map((l) => ({
            value: l,
            label: t(`language.${l}`),
          }))}
        />
        {queue.data && (
          <span className="text-sm text-ink-muted" role="status">
            {t('adminFoods.reviewLeft', { n: queue.data.total })}
          </span>
        )}
      </div>
      <p className="body-sm m-0 text-ink-muted">{t('readThrough.keys')}</p>
      {queue.error ? <ErrorNote>{errorText(t, queue.error)}</ErrorNote> : null}
      {!queue.data ? (
        <Spinner />
      ) : list.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-muted">{t('adminFoods.reviewEmpty')}</p>
      ) : (
        list.map((f) => (
          <FoodReviewCard
            key={`${locale}-${f.id}`}
            food={f}
            locale={locale}
            fieldId={fieldOf(f)}
            saving={save.isPending && save.variables?.id === f.id}
            errors={errors[f.id] ?? {}}
            onReviewed={(edit) => void markReviewed(f, edit)}
            onSkip={() => {
              next(f);
              setSkipped((s) => [...s.filter((x) => x !== f.id), f.id]);
            }}
          />
        ))
      )}
    </div>
  );
}

function FoodReviewCard({
  food: f,
  locale,
  fieldId,
  saving,
  errors,
  onReviewed,
  onSkip,
}: {
  food: AdminFoodDto;
  locale: ReviewLocale;
  fieldId: string;
  saving: boolean;
  errors: FieldErrors;
  onReviewed: (edit: { name: string; aliases: string[] }) => void;
  onSkip: () => void;
}) {
  const { t } = useTranslation();
  const mine = f.translations.find((tr) => tr.locale === locale);
  // What to translate from: Russian, or English for the Russian one itself.
  const original = f.translations.find((tr) => tr.locale === (locale === 'ru' ? 'en' : 'ru'));
  const [name, setName] = useState(mine?.name ?? '');
  const [aliases, setAliases] = useState((mine?.aliases ?? []).join(', '));
  const msg = (path: string) => (errors[path] ? t(`fieldErrors.${errors[path]}`) : undefined);
  const submit = () =>
    onReviewed({
      name,
      aliases: aliases
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean),
    });
  const onKeys = (ev: KeyboardEvent) => {
    if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) {
      ev.preventDefault();
      submit();
    } else if (ev.key === 'Escape') {
      ev.preventDefault();
      onSkip();
    }
  };
  return (
    // The keys work anywhere inside the card.
    <article
      onKeyDown={onKeys}
      aria-label={original?.name ?? mine?.name ?? f.slug ?? ''}
      className="flex flex-col gap-3 rounded-2xl bg-surface p-4"
    >
      {original && (
        <p className="body-sm m-0 text-ink-muted">
          {t('readThrough.original')}: <span className="text-ink">{original.name}</span>
        </p>
      )}
      <TextField
        id={fieldId}
        label={t('adminFoods.name')}
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={msg(`name.${locale}`)}
      />
      <TextField
        label={t('adminFoods.aliases')}
        value={aliases}
        onChange={(e) => setAliases(e.target.value)}
        error={msg(`aliases.${locale}`)}
      />
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" loading={saving} onClick={submit}>
          {t('readThrough.markReviewed')}
        </Button>
        <Button variant="ghost" onClick={onSkip}>
          {t('readThrough.skip')}
        </Button>
      </div>
    </article>
  );
}
