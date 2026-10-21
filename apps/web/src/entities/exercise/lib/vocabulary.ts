import { ARM_MOVEMENTS, BASE_MOVEMENTS, EQUIPMENT, MUSCLES } from '@athletic/core';
import { useTranslation } from 'react-i18next';
import type { ChipOption } from '@/shared/ui';

/** Catalogue vocabularies from core with their names in the UI language. */
export function useVocabulary() {
  const { t } = useTranslation();
  const options = <T extends string>(keys: readonly T[], ns: string): ChipOption<T>[] =>
    keys.map((value) => ({ value, label: t(`catalog.${ns}.${value}`) }));
  return {
    muscles: options(MUSCLES, 'muscle'),
    movements: [
      { label: t('catalog.movementGroup.base'), options: options(BASE_MOVEMENTS, 'movement') },
      { label: t('catalog.movementGroup.arm'), options: options(ARM_MOVEMENTS, 'movement') },
    ],
    equipment: options(EQUIPMENT, 'equipment'),
  };
}
