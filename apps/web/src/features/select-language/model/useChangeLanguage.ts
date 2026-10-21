import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

/** Switches the UI language and refetches content (exercise and programme names are localised). */
export function useChangeLanguage() {
  const { i18n } = useTranslation();
  const qc = useQueryClient();
  return async (locale: string) => {
    await i18n.changeLanguage(locale);
    void qc.invalidateQueries();
  };
}
