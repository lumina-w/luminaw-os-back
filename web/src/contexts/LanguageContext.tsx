import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { translations, type Locale, type Translations } from '../i18n/translations';
import { setOfflineMessages } from '../lib/offline';

interface LanguageContextValue {
  locale: Locale;
  t: Translations;
  toggleLocale: () => void;
  setLocale: (next: Locale) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

const STORAGE_KEY = 'luminaw_os_lang';

function initialLocale(): Locale {
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (saved === 'en' || saved === 'es') return saved;
  return navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
    window.localStorage.setItem(STORAGE_KEY, locale);
    const { requestRead, requestWrite, requestQueued } = translations[locale].offline;
    setOfflineMessages({ read: requestRead, write: requestWrite, queued: requestQueued });
  }, [locale]);

  const setLocale = useCallback((next: Locale) => setLocaleState(next), []);
  const toggleLocale = () => setLocaleState((prev) => (prev === 'en' ? 'es' : 'en'));

  return (
    <LanguageContext.Provider value={{ locale, t: translations[locale], toggleLocale, setLocale }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
