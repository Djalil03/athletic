import { DUMBBELL_STEPS, type Equipment } from '@athletic/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useVocabulary } from '@/entities/exercise';
import { currentLocale } from '@/shared/i18n';
import { errorText, formatKg } from '@/shared/lib';
import { useGetMe, type UpdateMeDtoDumbbellStep } from '@/shared/api';
import { Button, ErrorNote, SegmentedControl, Sheet, Spinner, toast } from '@/shared/ui';
import { toggle } from '../model/filters';
import { useDumbbellStep, useMyGym, useSaveGym } from '../model/gym';
import { ToggleChip } from './FilterChip';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * «Мой зал» from the profile menu (task 026): what equipment the gym has. The exercise picker
 * then shows only what can be done there (body weight always can).
 */
export function MyGymSheet({ open, onOpenChange }: Props) {
  const { t } = useTranslation();
  const loaded = useGetMe({ query: { staleTime: 5 * 60_000 } }).data !== undefined;
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('picker.myGym')}
      description={t('picker.myGymHint')}
      closeLabel={t('week.close')}
    >
      <div className="flex flex-col gap-6">
        <DumbbellStep />
        {/* The chosen equipment starts from the saved one: the form waits for the profile. */}
        {loaded ? <GymForm onDone={() => onOpenChange(false)} /> : <Spinner />}
      </div>
    </Sheet>
  );
}

/** «Шаг гантелей» (task 036): saved at once; double and linear programmes add this per hand. */
function DumbbellStep() {
  const { t } = useTranslation();
  const locale = currentLocale();
  const { step, save, error } = useDumbbellStep();
  return (
    <div className="flex flex-col gap-2">
      <SegmentedControl
        label={t('picker.dumbbellStep')}
        value={String(step)}
        onChange={(v) => void save(Number(v) as UpdateMeDtoDumbbellStep).catch(() => undefined)}
        options={DUMBBELL_STEPS.map((s) => ({
          value: String(s),
          label: `${formatKg(s, locale)} ${t('today.kg')}`,
        }))}
      />
      <p className="body-sm m-0 text-ink-muted">{t('picker.dumbbellStepHint')}</p>
      {error ? <ErrorNote>{errorText(t, error)}</ErrorNote> : null}
    </div>
  );
}

function GymForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const vocab = useVocabulary();
  const saved = useMyGym();
  const [chosen, setChosen] = useState<Equipment[]>(saved ?? []);
  const gym = useSaveGym();
  const save = (next: Equipment[] | null) =>
    void gym.save(next).then(() => {
      toast(t('picker.gymSaved'));
      onDone();
    });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('picker.equipment')}>
        {vocab.equipment
          .filter((o) => o.value !== 'body-only')
          .map((o) => (
            <ToggleChip
              key={o.value}
              pressed={chosen.includes(o.value)}
              onClick={() => setChosen((c) => toggle(c, o.value))}
            >
              {o.label}
            </ToggleChip>
          ))}
      </div>
      {gym.error ? <ErrorNote>{errorText(t, gym.error)}</ErrorNote> : null}
      <div className="flex flex-col gap-2">
        <Button
          variant="primary"
          size="lg"
          block
          onClick={() => save(chosen)}
          disabled={chosen.length === 0}
          loading={gym.saving}
          loadingText={t('today.saving')}
        >
          {t('picker.saveGym')}
        </Button>
        {saved !== null && (
          <Button variant="ghost" block onClick={() => save(null)}>
            {t('picker.clearGym')}
          </Button>
        )}
      </div>
    </div>
  );
}
