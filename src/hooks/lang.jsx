import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { STR } from './dict';

const LangCtx = createContext(null);

export function translate(key, lang, vars) {
  const row = STR[key];
  let s = row ? (lang === 'ar' ? row[0] : row[1]) : key;
  if (vars) {
    for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(String(vars[k]));
  }
  return s;
}

export function formatMoney(n, lang) {
  const num = Number(n) || 0;
  let body;
  try {
    body = new Intl.NumberFormat('fr-FR').format(num);
  } catch {
    body = String(num);
  }
  return body + ' ' + (lang === 'ar' ? 'أوقية' : 'MRU');
}

export function formatNum(n) {
  try {
    return new Intl.NumberFormat('fr-FR').format(Number(n) || 0);
  } catch {
    return String(n);
  }
}

export function formatDate(value, lang) {
  if (!value) return '';
  const d = new Date(value);
  if (isNaN(d.getTime())) return '';
  try {
    return d.toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'fr-FR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function LangProvider({ children }) {
  const [lang, setLang] = useState(() => {
    const saved = typeof localStorage !== 'undefined' && localStorage.getItem('ss_lang');
    return saved === 'fr' || saved === 'ar' ? saved : 'ar';
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('ss_lang', lang);
    } catch {
      /* ignore */
    }
  }, [lang]);

  const value = useMemo(
    () => ({
      lang,
      setLang,
      dir: lang === 'ar' ? 'rtl' : 'ltr',
      isRTL: lang === 'ar',
      toggle: () => setLang((l) => (l === 'ar' ? 'fr' : 'ar')),
      t: (key, vars) => translate(key, lang, vars),
      money: (n) => formatMoney(n, lang),
      num: (n) => formatNum(n),
      date: (v) => formatDate(v, lang),
    }),
    [lang]
  );

  return <LangCtx.Provider value={value}>{children}</LangCtx.Provider>;
}

export function useLang() {
  const ctx = useContext(LangCtx);
  if (!ctx) throw new Error('useLang outside provider');
  return ctx;
}
