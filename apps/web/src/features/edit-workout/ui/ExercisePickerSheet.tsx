import { Search } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useListExercises, type ExerciseDto } from '@/shared/api';
import { Sheet, Spinner } from '@/shared/ui';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "Заменить: …" or "+ упражнение". */
  title: string;
  /** The slot's alternatives, on top (replace only). */
  alternatives?: readonly ExerciseDto[];
  /** Not offered: the one already in the place. */
  exclude?: string;
  onPick: (exercise: ExerciseDto) => void;
}

const SEARCH_DELAY_MS = 250;

/**
 * Picks an exercise of the whole catalogue (task 020, SPEC notebook T3): the slot's alternatives
 * first, then the search by name (GET /exercises?query=, the user's language with Russian as a
 * fallback).
 */
export function ExercisePickerSheet({
  open,
  onOpenChange,
  title,
  alternatives = [],
  exclude,
  onPick,
}: Props) {
  const { t } = useTranslation();
  const inputId = useId();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    const id = window.setTimeout(() => setQuery(text.trim()), SEARCH_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [text]);
  const found = useListExercises(query ? { query } : undefined, { query: { enabled: open } });
  const others = (found.data?.items ?? []).filter(
    (e) => e.id !== exclude && !alternatives.some((a) => a.id === e.id),
  );
  const pick = (e: ExerciseDto) => {
    onPick(e);
    onOpenChange(false);
    setText('');
  };
  const option = (e: ExerciseDto) => (
    <li key={e.id}>
      <button
        type="button"
        onClick={() => pick(e)}
        className="body flex min-h-11 w-full cursor-pointer items-center rounded-md px-3 text-left text-ink hover:bg-surface-sunken"
      >
        {e.name}
      </button>
    </li>
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title} closeLabel={t('week.close')}>
      <div className="flex flex-col gap-4">
        <label htmlFor={inputId} className="sr-only">
          {t('notebook.search')}
        </label>
        <div className="flex h-12 items-center gap-2 rounded-lg bg-surface px-3 shadow-[inset_0_0_0_1px_var(--line)] focus-within:shadow-[inset_0_0_0_2px_var(--focus)]">
          <Search size={18} strokeWidth={2.2} aria-hidden className="text-ink-muted" />
          <input
            id={inputId}
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('notebook.search')}
            autoComplete="off"
            className="body h-full min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-muted"
          />
        </div>
        {alternatives.length > 0 && !query && (
          <section className="flex flex-col gap-1" aria-labelledby={`${inputId}-alt`}>
            <h3 id={`${inputId}-alt`} className="label m-0 text-ink-muted">
              {t('notebook.alternatives')}
            </h3>
            <ul className="m-0 flex list-none flex-col p-0">
              {alternatives.filter((a) => a.id !== exclude).map(option)}
            </ul>
          </section>
        )}
        <section className="flex flex-col gap-1" aria-labelledby={`${inputId}-all`}>
          <h3 id={`${inputId}-all`} className="label m-0 text-ink-muted">
            {t('notebook.catalog')}
          </h3>
          {found.isPending ? (
            <Spinner />
          ) : others.length === 0 ? (
            <p className="body-sm m-0 text-ink-muted" role="status">
              {t('notebook.nothing')}
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col p-0">{others.map(option)}</ul>
          )}
        </section>
      </div>
    </Sheet>
  );
}
