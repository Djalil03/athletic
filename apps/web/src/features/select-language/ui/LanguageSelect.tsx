import { LOCALES } from '@athletic/core';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { currentLocale } from '@/shared/i18n';

/** Switches the UI language and refetches content (exercise and programme names are localised). */
export function LanguageSelect() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  return (
    <select
      aria-label="Language"
      value={currentLocale()}
      onChange={async (e) => {
        await i18n.changeLanguage(e.target.value);
        void qc.invalidateQueries();
      }}
      className="h-9 rounded-full border border-rail bg-transparent px-3 text-sm text-dust"
    >
      {LOCALES.map((l) => (
        <option key={l} value={l}>
          {t(`language.${l}`)}
        </option>
      ))}
    </select>
  );
}
