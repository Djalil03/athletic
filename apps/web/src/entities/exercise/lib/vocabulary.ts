import {
  ARM_MOVEMENTS,
  BASE_MOVEMENTS,
  EQUIPMENT,
  EXERCISE_CATEGORIES,
  EXERCISE_LEVELS,
  FORCES,
  MECHANICS,
  MUSCLE_GROUP_KEYS,
  MUSCLE_GROUPS,
  MUSCLES,
} from '@athletic/core';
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
    categories: options(EXERCISE_CATEGORIES, 'category'),
    levels: options(EXERCISE_LEVELS, 'level'),
    mechanics: options(MECHANICS, 'mechanic'),
    forces: options(FORCES, 'force'),
    /** The filter's groups (task 026), each with its muscles. */
    muscleGroups: MUSCLE_GROUP_KEYS.map((group) => ({
      value: group,
      label: t(`catalog.muscleGroup.${group}`),
      muscles: options(MUSCLE_GROUPS[group], 'muscle'),
    })),
  };
}
