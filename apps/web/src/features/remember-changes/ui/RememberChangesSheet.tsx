import { useQueryClient } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getActiveProgramQueryKey,
  getGetTodayQueryKey,
  getListOverridesQueryKey,
  useGetWorkoutChanges,
  useRememberChanges,
  type WorkoutChangeDto,
} from '@/shared/api';
import { errorText } from '@/shared/lib';
import { Button, ErrorNote, Sheet, Toggle } from '@/shared/ui';

/** One change in words: "Брусья → Брусья в тренажёре", "Икры: 4 подхода вместо 3", … */
export function changeLabel(c: WorkoutChangeDto, t: TFunction): string {
  const name = c.exercise?.name ?? '';
  switch (c.kind) {
    case 'replace':
      return t('version.replace', { from: c.previous?.name ?? '', to: name });
    case 'sets':
      return t('version.sets', { name, count: c.sets ?? 0, m: c.previousSets ?? 0 });
    case 'hide':
      return t('version.hide', { name });
    case 'add':
      return t('version.add', { name });
    case 'reorder':
      return t('version.reorder');
  }
}

/**
 * "Запомнить в программе?" (task 021, SPEC notebook P1) over the result of a logged workout: what
 * it changed against its plan, each with a switch (off by default). "Запомнить" puts the chosen
 * ones into the athlete's own version; nothing to remember — no sheet, `onClose` at once.
 */
export function RememberChangesSheet({
  workoutId,
  onClose,
}: {
  workoutId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const changes = useGetWorkoutChanges(workoutId);
  const remember = useRememberChanges();
  const [chosen, setChosen] = useState<ReadonlySet<number>>(new Set());
  const list = changes.data ?? [];
  const nothing = changes.isSuccess && list.length === 0;
  useEffect(() => {
    // A workout to plan (or changes that cannot be had): nothing to ask.
    if (nothing || changes.isError) onClose();
  }, [nothing, changes.isError, onClose]);

  const save = async () => {
    const done = await remember
      .mutateAsync({ data: { workoutId, changes: [...chosen].sort((a, b) => a - b) } })
      .catch(() => null);
    if (!done) return;
    await Promise.all(
      [getGetTodayQueryKey(), getListOverridesQueryKey(), getActiveProgramQueryKey()].map(
        (queryKey) => qc.invalidateQueries({ queryKey }),
      ),
    );
    onClose();
  };

  return (
    <Sheet
      open={list.length > 0}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t('version.rememberTitle')}
      description={t('version.rememberHint')}
      closeLabel={t('week.close')}
      footer={
        <div className="flex flex-col gap-2">
          {remember.error ? <ErrorNote>{errorText(t, remember.error)}</ErrorNote> : null}
          <Button
            variant="primary"
            size="lg"
            block
            disabled={chosen.size === 0}
            onClick={() => void save()}
            loading={remember.isPending}
            loadingText={t('today.saving')}
          >
            {t('version.remember')}
          </Button>
          <Button variant="ghost" block onClick={onClose}>
            {t('version.skip')}
          </Button>
        </div>
      }
    >
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {list.map((c) => (
          <li key={c.index}>
            <Toggle
              label={changeLabel(c, t)}
              checked={chosen.has(c.index)}
              onChange={(on) =>
                setChosen((s) => {
                  const next = new Set(s);
                  if (on) next.add(c.index);
                  else next.delete(c.index);
                  return next;
                })
              }
            />
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
