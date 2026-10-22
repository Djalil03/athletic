import { useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import type { AdminExerciseDto } from '@/shared/api';
import { mediaUrl, type FieldErrors } from '@/shared/lib';
import { Button, TextArea, TextField } from '@/shared/ui';

export interface ReviewEdit {
  name: string;
  aliases: string[];
  technique: string | null;
}

interface Props {
  exercise: AdminExerciseDto;
  locale: 'ru' | 'kk';
  /** id of the name field: the queue moves the focus here. */
  fieldId: string;
  saving: boolean;
  errors: FieldErrors;
  onReviewed: (edit: ReviewEdit) => void;
  onSkip: () => void;
}

/**
 * One exercise of the read-through (task 029): the English original, the name, the gym aliases as
 * chips (Enter adds one), the instruction folded away. «Вычитано» — Ctrl+Enter; «Пропустить» — Esc.
 */
export function ReviewCard({
  exercise: e,
  locale,
  fieldId,
  saving,
  errors,
  onReviewed,
  onSkip,
}: Props) {
  const { t } = useTranslation();
  const mine = e.translations.find((tr) => tr.locale === locale);
  const original = e.translations.find((tr) => tr.locale === 'en');
  const [name, setName] = useState(mine?.name ?? '');
  const [aliases, setAliases] = useState<string[]>(mine?.aliases ?? []);
  const [draft, setDraft] = useState('');
  const [technique, setTechnique] = useState(mine?.technique ?? '');
  const msg = (path: string) => (errors[path] ? t(`fieldErrors.${errors[path]}`) : undefined);

  const addAlias = () => {
    const a = draft.trim().toLocaleLowerCase(locale);
    if (a && !aliases.includes(a)) setAliases([...aliases, a]);
    setDraft('');
  };
  const submit = () =>
    onReviewed({
      name,
      // A word still being typed counts too.
      aliases: draft.trim()
        ? [...new Set([...aliases, draft.trim().toLocaleLowerCase(locale)])]
        : aliases,
      technique: technique.trim() ? technique : null,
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
      aria-label={original?.name ?? e.slug}
      className="flex flex-col gap-4 rounded-2xl bg-surface p-4"
    >
      <div className="flex items-start gap-3">
        <span className="size-16 shrink-0 overflow-hidden rounded-lg bg-surface-sunken">
          {e.images[0] && (
            <img
              src={mediaUrl(e.images[0])}
              alt=""
              loading="lazy"
              width={64}
              height={64}
              className="size-full object-cover"
            />
          )}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="text-xs text-ink-muted">{t('readThrough.original')}</span>
          <span className="leading-snug">{original?.name ?? e.slug}</span>
        </span>
      </div>

      <TextField
        id={fieldId}
        label={t('exerciseForm.name')}
        value={name}
        onChange={(ev) => setName(ev.target.value)}
        error={msg('name')}
        maxLength={120}
        autoComplete="off"
      />

      <div className="flex flex-col gap-2">
        <label htmlFor={`${fieldId}-alias`} className="text-sm text-ink-muted">
          {t('readThrough.aliases')}
        </label>
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface px-2 py-1.5 focus-within:border-ink">
          {aliases.map((a) => (
            <span
              key={a}
              className="inline-flex h-8 items-center gap-1 rounded-full bg-surface-sunken pr-1 pl-3 text-sm"
            >
              {a}
              <button
                type="button"
                aria-label={t('readThrough.removeAlias', { name: a })}
                onClick={() => setAliases(aliases.filter((x) => x !== a))}
                className="grid size-6 place-items-center rounded-full text-ink-muted hover:text-ink"
              >
                <X size={14} strokeWidth={2.4} aria-hidden />
              </button>
            </span>
          ))}
          <input
            id={`${fieldId}-alias`}
            value={draft}
            onChange={(ev) => setDraft(ev.target.value)}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter' && !ev.ctrlKey && !ev.metaKey) {
                ev.preventDefault();
                addAlias();
              } else if (ev.key === 'Backspace' && !draft && aliases.length) {
                setAliases(aliases.slice(0, -1));
              }
            }}
            placeholder={t('readThrough.aliasesHint')}
            autoComplete="off"
            className="h-8 min-w-[8rem] flex-1 bg-transparent px-1 text-sm text-ink outline-none placeholder:text-ink-muted"
          />
        </div>
        {msg('aliases') && <p className="text-sm text-danger">{msg('aliases')}</p>}
      </div>

      <details className="rounded-xl bg-surface-sunken px-4 py-3">
        <summary className="cursor-pointer text-sm text-ink-muted">
          {t('readThrough.technique')}
        </summary>
        <div className="pt-3">
          <TextArea
            label={t('readThrough.technique')}
            value={technique}
            onChange={(ev) => setTechnique(ev.target.value)}
            rows={6}
          />
        </div>
      </details>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="primary"
          onClick={submit}
          loading={saving}
          loadingText={t('adminUi.saving')}
        >
          {t('readThrough.markReviewed')}
        </Button>
        <Button variant="ghost" onClick={onSkip}>
          {t('readThrough.skip')}
        </Button>
        <span className="text-xs text-ink-muted">{t('readThrough.keys')}</span>
      </div>
    </article>
  );
}
