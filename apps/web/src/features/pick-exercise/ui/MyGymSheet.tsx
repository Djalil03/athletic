import type { Equipment } from '@athletic/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useVocabulary } from '@/entities/exercise';
import { errorText } from '@/shared/lib';
import { Button, ErrorNote, Sheet, toast } from '@/shared/ui';
import { toggle } from '../model/filters';
import { useMyGym, useSaveGym } from '../model/gym';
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
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('picker.myGym')}
      description={t('picker.myGymHint')}
      closeLabel={t('week.close')}
    >
      <GymForm onDone={() => onOpenChange(false)} />
    </Sheet>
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
