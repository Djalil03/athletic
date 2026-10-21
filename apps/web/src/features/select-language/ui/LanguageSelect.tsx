import { LOCALES } from '@athletic/core';
import { useTranslation } from 'react-i18next';
import { currentLocale } from '@/shared/i18n';
import { useChangeLanguage } from '../model/useChangeLanguage';

/** A standalone language switch for pages without the profile menu (sign-in). */
export function LanguageSelect() {
  const { t } = useTranslation();
  const changeLanguage = useChangeLanguage();
  return (
    <select
      aria-label="Language"
      value={currentLocale()}
      onChange={(e) => changeLanguage(e.target.value)}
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
