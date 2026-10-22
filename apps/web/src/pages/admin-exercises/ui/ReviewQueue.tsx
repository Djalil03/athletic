import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getListAdminExercisesQueryKey,
  useListAdminExercises,
  useUpdateExerciseTranslation,
  type AdminExerciseDto,
} from '@/shared/api';
import { errorText, fieldErrorsOf, type FieldErrors } from '@/shared/lib';
import { Button, ErrorNote, SegmentedControl, Spinner, toast, Toggle } from '@/shared/ui';
import { ReviewCard, type ReviewEdit } from './ReviewCard';

const PAGE = 20;

/**
 * «Вычитка» (task 029, SPEC exercise-catalog I4): machine translations of one language, the 100
 * most used first, each a quick edit. A read-through one leaves the queue at once — the list is
 * not reloaded — and the focus goes to the next card, so ten in a row take only the keyboard.
 */
export function ReviewQueue() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const id = useId();
  const [locale, setLocale] = useState<'ru' | 'kk'>('ru');
  const [topFirst, setTopFirst] = useState(true);
  const [shown, setShown] = useState(PAGE);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, FieldErrors>>({});
  const [focusNext, setFocusNext] = useState<string | null>(null);
  const params = { translationStatus: 'machine' as const, locale };
  const queue = useListAdminExercises(params);
  const top = useListAdminExercises({ priority: 'top100' });
  const save = useUpdateExerciseTranslation();

  const nameIn = (e: AdminExerciseDto) =>
    e.translations.find((tr) => tr.locale === locale)?.name ?? e.slug;
  // The server puts the 100 most used first; without that, by name.
  const ordered = topFirst
    ? (queue.data ?? [])
    : [...(queue.data ?? [])].sort((a, b) => nameIn(a).localeCompare(nameIn(b), locale));
  // Skipped ones go to the end, in the order they were skipped.
  const list = [
    ...ordered.filter((e) => !skipped.includes(e.id)),
    ...skipped.flatMap((s) => ordered.filter((e) => e.id === s)),
  ];
  const visible = list.slice(0, shown);
  const fieldOf = (e: AdminExerciseDto) => `${id}-${e.id}`;
  const reviewed = (top.data ?? []).filter(
    (e) => e.translations.find((tr) => tr.locale === locale)?.status === 'reviewed',
  ).length;

  // The first card has the focus from the start; then the one after each action.
  const target = focusNext ?? (visible[0] ? fieldOf(visible[0]) : null);
  useEffect(() => {
    if (target) document.getElementById(target)?.focus();
  }, [target]);

  const next = (after: AdminExerciseDto) => {
    const i = visible.findIndex((e) => e.id === after.id);
    const following = visible[i + 1] ?? visible[i - 1];
    setFocusNext(following ? fieldOf(following) : null);
  };

  const markReviewed = async (e: AdminExerciseDto, edit: ReviewEdit) => {
    try {
      const saved = await save.mutateAsync({
        id: e.id,
        locale,
        data: { ...edit, status: 'reviewed' },
      });
      next(e);
      // Out of this queue at once; the counter's list takes the new version.
      qc.setQueryData<AdminExerciseDto[]>(getListAdminExercisesQueryKey(params), (old) =>
        old?.filter((x) => x.id !== e.id),
      );
      qc.setQueryData<AdminExerciseDto[]>(
        getListAdminExercisesQueryKey({ priority: 'top100' }),
        (old) => old?.map((x) => (x.id === e.id ? saved : x)),
      );
      setErrors(({ [e.id]: _, ...rest }) => rest);
    } catch (error) {
      setErrors((all) => ({ ...all, [e.id]: fieldErrorsOf(error) ?? {} }));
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
            setShown(PAGE);
            setFocusNext(null);
          }}
          options={[
            { value: 'ru', label: 'Русский' },
            { value: 'kk', label: 'Қазақша' },
          ]}
        />
        {top.data && (
          <span className="text-sm text-ink-muted" role="status">
            {t('readThrough.counter', { n: reviewed, total: top.data.length })}
          </span>
        )}
      </div>
      <Toggle label={t('readThrough.topFirst')} checked={topFirst} onChange={setTopFirst} />

      {queue.error ? <ErrorNote>{errorText(t, queue.error)}</ErrorNote> : null}
      {!queue.data ? (
        <Spinner />
      ) : list.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-muted">{t('readThrough.empty')}</p>
      ) : (
        <>
          {visible.map((e) => (
            <ReviewCard
              key={`${locale}-${e.id}`}
              exercise={e}
              locale={locale}
              fieldId={fieldOf(e)}
              saving={save.isPending && save.variables?.id === e.id}
              errors={errors[e.id] ?? {}}
              onReviewed={(edit) => void markReviewed(e, edit)}
              onSkip={() => {
                next(e);
                setSkipped((s) => [...s.filter((x) => x !== e.id), e.id]);
              }}
            />
          ))}
          {list.length > shown && (
            <Button variant="secondary" onClick={() => setShown((n) => n + PAGE)}>
              {t('progress.more')}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
