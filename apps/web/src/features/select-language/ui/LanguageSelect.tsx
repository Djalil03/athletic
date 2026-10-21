import { LOCALES } from '@athletic/core';
import { useTranslation } from 'react-i18next';
import { currentLocale } from '@/shared/i18n';
import { Select } from '@/shared/ui';
import { useChangeLanguage } from '../model/useChangeLanguage';

/** A standalone language switch for pages without the profile menu (sign-in). */
export function LanguageSelect() {
  const { t } = useTranslation();
  const changeLanguage = useChangeLanguage();
  return (
    <Select
      label={t('profile.language')}
      hideLabel
      value={currentLocale()}
      onChange={changeLanguage}
      options={LOCALES.map((l) => ({ value: l, label: t(`language.${l}`) }))}
      className="w-40"
    />
  );
}
