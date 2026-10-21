import { useQueryClient } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getActiveProgramQueryKey,
  getGetTodayQueryKey,
  getListOverridesQueryKey,
  useActiveProgram,
  useListOverrides,
  useResetOverrides,
  type OverrideItemDto,
} from '@/shared/api';
import { cn, errorText } from '@/shared/lib';
import { Badge, Button, Card, ErrorNote, Sheet } from '@/shared/ui';

/** What the athlete changed in a slot, "было у автора → стало", in one line. */
export function overrideLabel(item: OverrideItemDto, t: TFunction): string {
  const now = item.exercise.name;
  if (item.source === 'added') return t('version.add', { name: now });
  const author = item.authorExercise?.name ?? now;
  if (item.hidden) return t('version.hide', { name: author });
  const parts = [
    item.authorExercise && item.authorExercise.id !== item.exercise.id
      ? t('version.replace', { from: author, to: now })
      : null,
    item.sets !== null && item.sets !== undefined
      ? t('version.sets', { name: now, count: item.sets, m: item.authorSets ?? 0 })
      : null,
    item.moved ? t('version.moved', { name: now }) : null,
  ];
  return parts.filter(Boolean).join(' · ');
}

/**
 * The athlete's own version of the running programme (task 021, SPEC notebook P2): "Изменено: N",
 * the edits — what the author had and what it is now — each with "Вернуть", and "Вернуть всё
 * как у автора" after a confirmation. Nothing changed: nothing shown.
 */
export function ProgramVersionCard() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const listId = useId();
  const active = useActiveProgram();
  const overrides = useListOverrides({ query: { enabled: Boolean(active.data) } });
  const reset = useResetOverrides();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const items = overrides.data ?? [];
  if (!active.data || items.length === 0) return null;

  const resetTo = async (slotIds?: string[]) => {
    const done = await reset.mutateAsync({ data: slotIds ? { slotIds } : {} }).catch(() => null);
    if (!done) return;
    await Promise.all(
      [getListOverridesQueryKey(), getGetTodayQueryKey(), getActiveProgramQueryKey()].map(
        (queryKey) => qc.invalidateQueries({ queryKey }),
      ),
    );
  };

  return (
    <Card tone="flat" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 className="heading m-0">{t('version.title')}</h2>
          <span className="body-sm text-ink-muted">{active.data.programName}</span>
        </div>
        <Badge tone="accent">{t('version.changed', { n: items.length })}</Badge>
      </div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        className="label flex min-h-11 cursor-pointer items-center gap-2 self-start rounded-md text-ink"
      >
        {t('version.show')}
        <ChevronDown
          size={18}
          strokeWidth={2.2}
          aria-hidden
          className={cn('transition-transform duration-(--duration-fast)', open && 'rotate-180')}
        />
      </button>
      {reset.error ? <ErrorNote>{errorText(t, reset.error)}</ErrorNote> : null}
      {open && (
        <div id={listId} className="flex flex-col gap-3">
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {items.map((item) => (
              <li
                key={item.slotId}
                className="flex items-center justify-between gap-3 rounded-lg bg-surface-sunken px-4 py-3"
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="caption text-ink-muted">{item.sessionName}</span>
                  <span className="body">{overrideLabel(item, t)}</span>
                </span>
                <Button
                  variant="secondary"
                  onClick={() => void resetTo([item.slotId])}
                  disabled={reset.isPending}
                >
                  {t('version.reset')}
                </Button>
              </li>
            ))}
          </ul>
          <Button variant="ghost" className="self-start" onClick={() => setConfirming(true)}>
            {t('version.resetAll')}
          </Button>
        </div>
      )}
      <Sheet
        open={confirming}
        onOpenChange={setConfirming}
        title={t('version.resetAll')}
        closeLabel={t('week.close')}
        footer={
          <div className="flex flex-col gap-2">
            <Button
              variant="primary"
              size="lg"
              block
              loading={reset.isPending}
              loadingText={t('today.saving')}
              onClick={() =>
                void resetTo().then(() => {
                  setConfirming(false);
                  setOpen(false);
                })
              }
            >
              {t('version.reset')}
            </Button>
            <Button variant="ghost" block onClick={() => setConfirming(false)}>
              {t('version.cancel')}
            </Button>
          </div>
        }
      >
        <p className="body m-0">{t('version.resetAllHint')}</p>
      </Sheet>
    </Card>
  );
}
