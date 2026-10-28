import { MoreHorizontal } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatRest } from '@/features/rest-timer';
import { IconButton, Menu, MenuItem, MenuRadioGroup, MenuSeparator } from '@/shared/ui';

/** «Отдых: 1:00 / 1:30 / 2:00 / 3:00» (SPEC app-v2 W7). */
const REST_CHOICES = [60, 90, 120, 180] as const;

export interface ExerciseMenuActions {
  onReplace: () => void;
  onRemove: () => void;
  onAddSet: () => void;
  onRemoveLastSet: () => void;
  onMove: (delta: -1 | 1) => void;
  /** The rest target of this exercise for this workout, seconds. */
  onRestTarget: (seconds: number) => void;
  /** «Добавить разминку» / «Убрать разминку» (W6); null — no warm-up to give (no weight yet). */
  warmup: { kind: 'add' | 'remove'; run: () => void } | null;
}

/**
 * «⋯» of an exercise, the same in «Обзор» and «Фокус»: replace, leave out, sets, the rest target
 * for this workout, up / down (the keyboard way of reordering).
 */
export function ExerciseMenu({
  name,
  hasSets,
  isFirst,
  isLast,
  restTarget,
  actions,
}: {
  name: string;
  hasSets: boolean;
  isFirst: boolean;
  isLast: boolean;
  restTarget: number;
  actions: ExerciseMenuActions;
}) {
  const { t } = useTranslation();
  return (
    <Menu
      trigger={
        <IconButton variant="ghost" aria-label={t('notebook.exerciseMenu', { name })}>
          <MoreHorizontal size={20} strokeWidth={2.2} aria-hidden />
        </IconButton>
      }
    >
      <MenuItem onSelect={actions.onReplace}>{t('notebook.replace')}</MenuItem>
      <MenuItem onSelect={actions.onRemove}>{t('notebook.remove')}</MenuItem>
      <MenuItem onSelect={actions.onAddSet}>{t('notebook.addSet')}</MenuItem>
      {actions.warmup && (
        <MenuItem onSelect={actions.warmup.run}>
          {actions.warmup.kind === 'add' ? t('notebook.warmupAdd') : t('notebook.warmupRemove')}
        </MenuItem>
      )}
      {hasSets && <MenuItem onSelect={actions.onRemoveLastSet}>{t('notebook.removeSet')}</MenuItem>}
      <MenuSeparator />
      <MenuRadioGroup
        label={t('rest.title')}
        value={String(restTarget)}
        onChange={(v) => actions.onRestTarget(Number(v))}
        options={REST_CHOICES.map((s) => ({
          value: String(s),
          label: t('rest.target', { t: formatRest(s) }),
        }))}
      />
      {(!isFirst || !isLast) && <MenuSeparator />}
      {!isFirst && <MenuItem onSelect={() => actions.onMove(-1)}>{t('notebook.up')}</MenuItem>}
      {!isLast && <MenuItem onSelect={() => actions.onMove(1)}>{t('notebook.down')}</MenuItem>}
    </Menu>
  );
}
