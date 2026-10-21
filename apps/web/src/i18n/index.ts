import { DEFAULT_LOCALE, LOCALES, type Locale } from '@athletic/core';
import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import { setApiLocale } from '../api/http';
import { en } from './en';
import { kk } from './kk';
import { ru } from './ru';

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { ru: { translation: ru }, kk: { translation: kk }, en: { translation: en } },
    supportedLngs: [...LOCALES],
    fallbackLng: DEFAULT_LOCALE,
    nonExplicitSupportedLngs: true,
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      lookupLocalStorage: 'athletic.locale',
    },
  });

export const currentLocale = (): Locale => {
  const lng = (i18n.resolvedLanguage ?? DEFAULT_LOCALE).slice(0, 2);
  return (LOCALES as readonly string[]).includes(lng) ? (lng as Locale) : DEFAULT_LOCALE;
};

setApiLocale(currentLocale());
i18n.on('languageChanged', () => {
  setApiLocale(currentLocale());
  document.documentElement.lang = currentLocale();
});
document.documentElement.lang = currentLocale();

export default i18n;
