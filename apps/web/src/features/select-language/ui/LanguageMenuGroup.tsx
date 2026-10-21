import { LOCALES } from '@athletic/core';
import { useTranslation } from 'react-i18next';
import { currentLocale } from '@/shared/i18n';
import { MenuRadioGroup } from '@/shared/ui';
import { useChangeLanguage } from '../model/useChangeLanguage';

/** The language inside the profile menu. */
export function LanguageMenuGroup() {
  const { t } = useTranslation();
  const changeLanguage = useChangeLanguage();
  return (
    <MenuRadioGroup
      label={t('profile.language')}
      value={currentLocale()}
      onChange={changeLanguage}
      options={LOCALES.map((l) => ({ value: l, label: t(`language.${l}`) }))}
    />
  );
}
