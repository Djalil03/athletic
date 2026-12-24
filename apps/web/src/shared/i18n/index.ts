import { DEFAULT_LOCALE, LOCALES, type Locale } from '@athletic/core';
import i18n, { type BackendModule } from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import { setApiLocale } from '../api';
import { ru } from './ru';

/**
 * Russian ships with the app; Kazakh and English are separate files, loaded when that language is
 * the one in use (task 066: the first screen should not carry two languages nobody reads).
 */
const LAZY: Record<string, () => Promise<object>> = {
  kk: () => import('./kk').then((m) => m.kk),
  en: () => import('./en').then((m) => m.en),
};
const lazyLocales: BackendModule = {
  type: 'backend',
  init: () => undefined,
  read(language, _namespace, callback) {
    const load = LAZY[language];
    if (!load) return callback(null, {});
    load().then(
      (messages) => callback(null, messages),
      (error: unknown) => callback(error instanceof Error ? error : new Error('locale'), null),
    );
  },
};

/** The language in use is ready (its file loaded): the app starts after it. */
export const i18nReady = i18n
  .use(lazyLocales)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { ru: { translation: ru } },
    partialBundledLanguages: true,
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
