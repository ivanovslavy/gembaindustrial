import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import bg from './bg.json';
import es from './es.json';

const LANGS = ['en', 'bg', 'es'];

// The starting language comes from the URL (/bg/..., /es/...), not a fixed 'en'.
// Before 2026-12-05 every page first rendered in English and only switched in a
// useEffect, so a rendering crawler could snapshot /es as a copy of /en.
// On the server (prerender) there is no window; entry-server.jsx sets the language
// explicitly before each render.
function initialLang() {
  if (typeof window === 'undefined') return 'en';
  const seg = window.location.pathname.split('/')[1];
  return LANGS.includes(seg) ? seg : 'en';
}

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      bg: { translation: bg },
      es: { translation: es },
    },
    lng: initialLang(),
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
  });

export default i18n;
