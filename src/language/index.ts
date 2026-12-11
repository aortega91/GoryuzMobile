import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import es from './es.json';
import en from './en.json';
import pt from './pt.json';

const resources = {
  es: { translation: es },
  en: { translation: en },
  pt: { translation: pt },
};

type SupportedLanguage = keyof typeof resources;

/**
 * The phone's language, if the app has it; Spanish otherwise. This is what the
 * screens before sign-in (login, loading) are shown in. Once signed in, the
 * language saved in the user's profile takes over (see Home and Profile).
 */
function getDeviceLanguage(): SupportedLanguage {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale ?? '';
    const code = locale.slice(0, 2).toLowerCase();
    return code in resources ? (code as SupportedLanguage) : 'es';
  } catch {
    return 'es';
  }
}

i18n.use(initReactI18next).init({
  resources,
  lng: getDeviceLanguage(),
  fallbackLng: 'es',
  interpolation: {
    escapeValue: false, // React already escapes
  },
  compatibilityJSON: 'v4',
});

export default i18n;
