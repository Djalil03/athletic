import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useVocabulary } from '@/entities/exercise';
import { Button, toast } from '@/shared/ui';
import {
  activeFilters,
  toggle,
  withMuscle,
  withMuscleGroup,
  withoutFilter,
  type ActiveFilter,
  type PickerFilters,
} from '../model/filters';
import { useSaveGym } from '../model/gym';
import { PanelChip, RemovableChip, ToggleChip } from './FilterChip';

type Panel = 'muscles' | 'equipment' | 'category' | 'level';

interface Props {
  filters: PickerFilters;
  onChange: (filters: PickerFilters) => void;
  /** The profile has «Мой зал»: the switch makes sense. */
  hasGym: boolean;
}

/**
 * The chips under the search (task 026): «Мой зал» and four panels — muscles by group, equipment
 * (saved as the gym from there), category, level. What is chosen stays visible with its "×".
 */
export function FilterBar({ filters: f, onChange, hasGym }: Props) {
  const { t } = useTranslation();
  const vocab = useVocabulary();
  const id = useId();
  const [panel, setPanel] = useState<Panel | null>(null);
  const gym = useSaveGym();
  const open = (p: Panel) => setPanel((now) => (now === p ? null : p));

  const labelOf = (a: ActiveFilter): string => {
    switch (a.kind) {
      case 'muscleGroup':
        return t(`catalog.muscleGroup.${a.value}`);
      case 'muscle':
        return t(`catalog.muscle.${a.value}`);
      case 'equipment':
        return t(`catalog.equipment.${a.value}`);
      case 'category':
        return t(`catalog.category.${a.value}`);
      case 'level':
        return t(`catalog.level.${a.value}`);
    }
  };
  const chosen = activeFilters(f);
  const panelId = `${id}-panel`;

  return (
    <div className="flex flex-col gap-3">
      {/* One scrolling row on a phone; the page itself never scrolls sideways. */}
      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {(hasGym || f.myGym) && (
          <ToggleChip pressed={f.myGym} onClick={() => onChange({ ...f, myGym: !f.myGym })}>
            {t('picker.myGym')}
          </ToggleChip>
        )}
        <PanelChip
          expanded={panel === 'muscles'}
          controls={panelId}
          count={f.muscleGroup || f.muscle ? 1 : 0}
          onClick={() => open('muscles')}
        >
          {t('picker.muscles')}
        </PanelChip>
        <PanelChip
          expanded={panel === 'equipment'}
          controls={panelId}
          count={f.equipment.length}
          onClick={() => open('equipment')}
        >
          {t('picker.equipment')}
        </PanelChip>
        <PanelChip
          expanded={panel === 'category'}
          controls={panelId}
          count={f.categories.length}
          onClick={() => open('category')}
        >
          {t('picker.category')}
        </PanelChip>
        <PanelChip
          expanded={panel === 'level'}
          controls={panelId}
          count={f.level ? 1 : 0}
          onClick={() => open('level')}
        >
          {t('picker.level')}
        </PanelChip>
      </div>

      {panel && (
        <div id={panelId} className="flex flex-col gap-3 rounded-lg bg-surface-sunken p-3">
          {panel === 'muscles' &&
            vocab.muscleGroups.map((g) => (
              <div
                key={g.value}
                className="flex flex-col gap-1.5"
                role="group"
                aria-label={g.label}
              >
                {g.muscles.length > 1 && (
                  <span aria-hidden className="caption text-ink-muted">
                    {g.label}
                  </span>
                )}
                <div className="flex flex-wrap gap-2">
                  {/* A one-muscle group is just that muscle; a bigger one has "Вся группа" first. */}
                  <ToggleChip
                    pressed={f.muscleGroup === g.value}
                    onClick={() => onChange(withMuscleGroup(f, g.value))}
                  >
                    {g.muscles.length > 1 ? t('picker.wholeGroup') : g.label}
                  </ToggleChip>
                  {g.muscles.length > 1 &&
                    g.muscles.map((m) => (
                      <ToggleChip
                        key={m.value}
                        pressed={f.muscle === m.value}
                        onClick={() => onChange(withMuscle(f, m.value))}
                      >
                        {m.label}
                      </ToggleChip>
                    ))}
                </div>
              </div>
            ))}
          {panel === 'equipment' && (
            <>
              <div className="flex flex-wrap gap-2">
                {vocab.equipment.map((o) => (
                  <ToggleChip
                    key={o.value}
                    pressed={f.equipment.includes(o.value)}
                    onClick={() => onChange({ ...f, equipment: toggle(f.equipment, o.value) })}
                  >
                    {o.label}
                  </ToggleChip>
                ))}
              </div>
              <Button
                variant="secondary"
                className="self-start"
                disabled={f.equipment.length === 0}
                loading={gym.saving}
                loadingText={t('today.saving')}
                onClick={() =>
                  void gym
                    .save(f.equipment)
                    .then(() => {
                      // The gym now filters by itself; the chips were only the draft of it.
                      onChange({ ...f, equipment: [], myGym: true });
                      setPanel(null);
                      toast(t('picker.gymSaved'));
                    })
                    .catch(() => toast(t('errors.generic'), 'error'))
                }
              >
                {t('picker.saveGym')}
              </Button>
            </>
          )}
          {panel === 'category' && (
            <div className="flex flex-wrap gap-2">
              {vocab.categories.map((o) => (
                <ToggleChip
                  key={o.value}
                  pressed={f.categories.includes(o.value)}
                  onClick={() => onChange({ ...f, categories: toggle(f.categories, o.value) })}
                >
                  {o.label}
                </ToggleChip>
              ))}
            </div>
          )}
          {panel === 'level' && (
            <div className="flex flex-wrap gap-2">
              {vocab.levels.map((o) => (
                <ToggleChip
                  key={o.value}
                  pressed={f.level === o.value}
                  onClick={() => onChange({ ...f, level: f.level === o.value ? null : o.value })}
                >
                  {o.label}
                </ToggleChip>
              ))}
            </div>
          )}
        </div>
      )}

      {chosen.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {chosen.map((a) => (
            <RemovableChip
              key={`${a.kind}:${a.value}`}
              label={labelOf(a)}
              removeLabel={t('picker.removeFilter', { name: labelOf(a) })}
              onRemove={() => onChange(withoutFilter(f, a))}
            />
          ))}
        </div>
      )}
    </div>
  );
}
