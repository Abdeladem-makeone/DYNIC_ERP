import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import fr from './locales/fr.json';
import en from './locales/en.json';
import ar from './locales/ar.json';
import es from './locales/es.json';

export const SUPPORTED_LANGUAGES = [
  { code: 'fr', label: 'Français',  nativeLabel: 'Français',  flag: '🇫🇷', dir: 'ltr' },
  { code: 'en', label: 'English',   nativeLabel: 'English',   flag: '🇬🇧', dir: 'ltr' },
  { code: 'ar', label: 'Arabe',     nativeLabel: 'العربية',    flag: '🇸🇦', dir: 'rtl' },
  { code: 'es', label: 'Espagnol',  nativeLabel: 'Español',   flag: '🇪🇸', dir: 'ltr' },
] as const;

export type LangCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      fr: { translation: fr },
      en: { translation: en },
      ar: { translation: ar },
      es: { translation: es },
    },
    fallbackLng: 'fr',
    supportedLngs: ['fr', 'en', 'ar', 'es'],
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      lookupLocalStorage: 'dynic_lang',
    },
    interpolation: {
      escapeValue: false, // React escapes by default
    },
  });

/** Applique dir + lang sur <html> — à appeler après chaque changement de langue */
export function applyHtmlDir(lang: string) {
  const isRTL = lang === 'ar';
  document.documentElement.lang = lang;
  document.documentElement.dir  = isRTL ? 'rtl' : 'ltr';
}

// Applique immédiatement au chargement
applyHtmlDir(i18n.language);

// Synchronise à chaque changement
i18n.on('languageChanged', applyHtmlDir);

export default i18n;
